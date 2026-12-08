from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models import User
from app.schemas import (
    AISummaryOut,
    BoardCreate,
    BoardDetailOut,
    BoardRenameOut,
    BoardSummaryItemOut,
    BoardUpdate,
    MemberInviteRequest,
    MemberOut,
    MemberRoleUpdate,
)
from app.services.ai_service import generate_board_summary, get_cached_summary
from app.services.board_service import (
    add_board_member,
    create_board,
    delete_board,
    get_board_detail,
    list_board_members,
    list_user_boards,
    remove_board_member,
    rename_board,
    update_board_member_role,
)

router = APIRouter(prefix="/boards", tags=["boards"])


@router.get("", response_model=list[BoardSummaryItemOut])
def get_boards(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[BoardSummaryItemOut]:
    """List boards accessible to the authenticated user."""
    return list_user_boards(db, current_user.id)


@router.post("", response_model=BoardSummaryItemOut, status_code=status.HTTP_201_CREATED)
def post_board(
    payload: BoardCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BoardSummaryItemOut:
    """Create a new board owned by the authenticated user."""
    return create_board(db, current_user.id, payload)


@router.get("/{board_id}", response_model=BoardDetailOut)
def get_board(
    board_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BoardDetailOut:
    """Retrieve a board with ordered lists, cards, cached AI summary, and caller role."""
    return get_board_detail(db, board_id, current_user.id)


@router.patch("/{board_id}", response_model=BoardRenameOut)
def patch_board(
    board_id: int,
    payload: BoardUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BoardRenameOut:
    """Rename a board (owner only)."""
    return rename_board(db, board_id, current_user.id, payload)


@router.delete("/{board_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_board_route(
    board_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    """Delete a board (owner only)."""
    delete_board(db, board_id, current_user.id)


@router.get("/{board_id}/members", response_model=list[MemberOut])
def get_members(
    board_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[MemberOut]:
    """List board members and their roles."""
    return list_board_members(db, board_id, current_user.id)


@router.post("/{board_id}/members", response_model=MemberOut, status_code=status.HTTP_201_CREATED)
def post_member(
    board_id: int,
    payload: MemberInviteRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MemberOut:
    """Add an existing user to a board (owner only)."""
    return add_board_member(db, board_id, current_user.id, payload)


@router.patch("/{board_id}/members/{user_id}", response_model=MemberOut)
def patch_member(
    board_id: int,
    user_id: int,
    payload: MemberRoleUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MemberOut:
    """Update a board member's role (owner only)."""
    return update_board_member_role(db, board_id, current_user.id, user_id, payload)


@router.delete("/{board_id}/members/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_member(
    board_id: int,
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    """Remove a member from a board (owner only)."""
    remove_board_member(db, board_id, current_user.id, user_id)


@router.get("/{board_id}/summary", response_model=AISummaryOut)
def get_summary(
    board_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AISummaryOut:
    """Return the cached AI summary for a board (owner/member/viewer)."""
    return get_cached_summary(db, board_id, current_user.id)


@router.post("/{board_id}/summary", response_model=AISummaryOut)
def post_summary(
    board_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AISummaryOut:
    """Generate and persist a fresh AI summary for a board (owner/member only)."""
    return generate_board_summary(db, board_id, current_user.id)
