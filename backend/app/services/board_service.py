from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.security import normalize_email
from app.models import Board, BoardList, BoardMember, User
from app.schemas import (
    BoardCreate,
    BoardDetailOut,
    BoardRenameOut,
    BoardSummaryItemOut,
    BoardUpdate,
    ListOut,
    MemberInviteRequest,
    MemberOut,
    MemberRoleUpdate,
)
from app.services.permission_service import ALL_ROLES, OWNER_ROLES, verify_board_role


def _require_non_blank(value: str, field_name: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"{field_name} cannot be blank",
        )
    return cleaned


def list_user_boards(db: Session, user_id: int) -> list[BoardSummaryItemOut]:
    """Return all boards the user belongs to along with their role."""
    rows = db.execute(
        select(Board, BoardMember.role)
        .join(BoardMember, BoardMember.board_id == Board.id)
        .where(BoardMember.user_id == user_id)
        .order_by(Board.created_at.asc(), Board.id.asc())
    ).all()
    return [
        BoardSummaryItemOut(
            id=board.id,
            title=board.title,
            role=role,
            created_at=board.created_at,
        )
        for board, role in rows
    ]


def create_board(db: Session, user_id: int, payload: BoardCreate) -> BoardSummaryItemOut:
    """Create a new board and assign the creator as its owner."""
    title = _require_non_blank(payload.title, "Board title")
    board = Board(title=title)
    db.add(board)
    db.flush()

    db.add(BoardMember(board_id=board.id, user_id=user_id, role="owner"))
    db.commit()
    db.refresh(board)

    return BoardSummaryItemOut(
        id=board.id,
        title=board.title,
        role="owner",
        created_at=board.created_at,
    )


def get_board_detail(db: Session, board_id: int, user_id: int) -> BoardDetailOut:
    """Return full board state with ordered lists and cards for any member."""
    _, membership = verify_board_role(db, board_id, user_id, ALL_ROLES)

    board = db.scalar(
        select(Board)
        .options(selectinload(Board.lists).selectinload(BoardList.cards))
        .where(Board.id == board_id)
    )
    assert board is not None

    return BoardDetailOut(
        id=board.id,
        title=board.title,
        role=membership.role,
        ai_summary=board.ai_summary,
        ai_summary_updated_at=board.ai_summary_updated_at,
        created_at=board.created_at,
        lists=[ListOut.model_validate(lst) for lst in board.lists],
    )


def rename_board(db: Session, board_id: int, user_id: int, payload: BoardUpdate) -> BoardRenameOut:
    """Rename a board (owner only)."""
    board, _ = verify_board_role(db, board_id, user_id, OWNER_ROLES)
    board.title = _require_non_blank(payload.title, "Board title")
    db.commit()
    db.refresh(board)
    return BoardRenameOut.model_validate(board)


def delete_board(db: Session, board_id: int, user_id: int) -> None:
    """Delete a board and cascade to lists, cards, and memberships (owner only)."""
    board, _ = verify_board_role(db, board_id, user_id, OWNER_ROLES)
    db.delete(board)
    db.commit()


def list_board_members(db: Session, board_id: int, user_id: int) -> list[MemberOut]:
    """List all members of a board and their assigned roles."""
    verify_board_role(db, board_id, user_id, ALL_ROLES)
    rows = db.execute(
        select(BoardMember, User)
        .join(User, User.id == BoardMember.user_id)
        .where(BoardMember.board_id == board_id)
        .order_by(BoardMember.created_at.asc(), BoardMember.id.asc())
    ).all()
    return [
        MemberOut(
            user_id=user.id,
            email=user.email,
            name=user.name,
            role=membership.role,
        )
        for membership, user in rows
    ]


def add_board_member(
    db: Session,
    board_id: int,
    actor_user_id: int,
    payload: MemberInviteRequest,
) -> MemberOut:
    """Add an existing user to a board with the specified role (owner only)."""
    verify_board_role(db, board_id, actor_user_id, OWNER_ROLES)

    email = normalize_email(payload.email)
    target_user = db.scalar(select(User).where(User.email == email))
    if target_user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No registered user found with that email",
        )

    existing = db.scalar(
        select(BoardMember).where(
            BoardMember.board_id == board_id,
            BoardMember.user_id == target_user.id,
        )
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="User is already a member of this board",
        )

    membership = BoardMember(board_id=board_id, user_id=target_user.id, role=payload.role)
    db.add(membership)
    db.commit()
    return MemberOut(
        user_id=target_user.id,
        email=target_user.email,
        name=target_user.name,
        role=membership.role,
    )


def _ensure_not_last_owner(db: Session, board_id: int, target_membership: BoardMember) -> None:
    """Prevent demoting or removing the sole remaining owner of a board."""
    if target_membership.role != "owner":
        return
    owner_count = db.scalar(
        select(func.count(BoardMember.id)).where(
            BoardMember.board_id == board_id,
            BoardMember.role == "owner",
        )
    )
    if owner_count is not None and owner_count <= 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot remove or demote the last owner of a board",
        )


def _get_target_membership(db: Session, board_id: int, target_user_id: int) -> tuple[BoardMember, User]:
    row = db.execute(
        select(BoardMember, User)
        .join(User, User.id == BoardMember.user_id)
        .where(
            BoardMember.board_id == board_id,
            BoardMember.user_id == target_user_id,
        )
    ).first()
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Board member not found")
    return row[0], row[1]


def update_board_member_role(
    db: Session,
    board_id: int,
    actor_user_id: int,
    target_user_id: int,
    payload: MemberRoleUpdate,
) -> MemberOut:
    """Change a board member's role (owner only), preserving at least one owner."""
    verify_board_role(db, board_id, actor_user_id, OWNER_ROLES)
    target_membership, target_user = _get_target_membership(db, board_id, target_user_id)

    if payload.role != "owner":
        _ensure_not_last_owner(db, board_id, target_membership)

    target_membership.role = payload.role
    db.commit()
    return MemberOut(
        user_id=target_user.id,
        email=target_user.email,
        name=target_user.name,
        role=target_membership.role,
    )


def remove_board_member(
    db: Session,
    board_id: int,
    actor_user_id: int,
    target_user_id: int,
) -> None:
    """Remove a member from a board (owner only), preserving at least one owner."""
    verify_board_role(db, board_id, actor_user_id, OWNER_ROLES)
    target_membership, _ = _get_target_membership(db, board_id, target_user_id)
    _ensure_not_last_owner(db, board_id, target_membership)

    db.delete(target_membership)
    db.commit()
