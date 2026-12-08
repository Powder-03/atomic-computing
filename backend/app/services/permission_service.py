from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models import Board, BoardList, BoardMember, Card

ALL_ROLES: frozenset[str] = frozenset({"owner", "member", "viewer"})
EDIT_ROLES: frozenset[str] = frozenset({"owner", "member"})
OWNER_ROLES: frozenset[str] = frozenset({"owner"})


def verify_board_role(
    db: Session,
    board_id: int,
    user_id: int,
    allowed_roles: frozenset[str],
) -> tuple[Board, BoardMember]:
    """Verify the board exists and the user holds one of the allowed roles."""
    board = db.get(Board, board_id)
    if board is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Board not found")

    membership = db.scalar(
        select(BoardMember).where(
            BoardMember.board_id == board_id,
            BoardMember.user_id == user_id,
        )
    )
    if membership is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not a member of this board",
        )
    if membership.role not in allowed_roles:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient permissions for this action",
        )
    return board, membership


def verify_list_role(
    db: Session,
    list_id: int,
    user_id: int,
    allowed_roles: frozenset[str],
) -> tuple[BoardList, BoardMember]:
    """Resolve a list's parent board and verify the user's role on that board."""
    board_list = db.get(BoardList, list_id)
    if board_list is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="List not found")

    _, membership = verify_board_role(db, board_list.board_id, user_id, allowed_roles)
    return board_list, membership


def verify_card_role(
    db: Session,
    card_id: int,
    user_id: int,
    allowed_roles: frozenset[str],
) -> tuple[Card, BoardMember]:
    """Resolve a card's parent board and verify the user's role on that board."""
    card = db.scalar(
        select(Card).options(selectinload(Card.board_list)).where(Card.id == card_id)
    )
    if card is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Card not found")

    _, membership = verify_board_role(db, card.board_list.board_id, user_id, allowed_roles)
    return card, membership
