from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import BoardList
from app.schemas import ListCreate, ListMoveOut, ListMoveRequest, ListOut, ListSummaryOut, ListUpdate
from app.services.common import insert_at_clamped_position, reindex_positions, require_non_blank
from app.services.permission_service import EDIT_ROLES, verify_board_role, verify_list_role


def _get_ordered_board_lists(db: Session, board_id: int) -> list[BoardList]:
    return list(
        db.scalars(
            select(BoardList)
            .where(BoardList.board_id == board_id)
            .order_by(BoardList.position.asc(), BoardList.id.asc())
        ).all()
    )


def create_list(db: Session, board_id: int, user_id: int, payload: ListCreate) -> ListOut:
    """Create a new list at the end of a board (owner/member)."""
    verify_board_role(db, board_id, user_id, EDIT_ROLES)
    title = require_non_blank(payload.title, "List title")

    next_position = db.scalar(select(func.count(BoardList.id)).where(BoardList.board_id == board_id)) or 0
    board_list = BoardList(board_id=board_id, title=title, position=next_position)
    db.add(board_list)
    db.commit()
    db.refresh(board_list)

    return ListOut(
        id=board_list.id,
        board_id=board_list.board_id,
        title=board_list.title,
        position=board_list.position,
        created_at=board_list.created_at,
        cards=[],
    )


def rename_list(db: Session, list_id: int, user_id: int, payload: ListUpdate) -> ListSummaryOut:
    """Rename a list (owner/member)."""
    board_list, _ = verify_list_role(db, list_id, user_id, EDIT_ROLES)
    board_list.title = require_non_blank(payload.title, "List title")
    db.commit()
    db.refresh(board_list)
    return ListSummaryOut.model_validate(board_list)


def move_list(db: Session, list_id: int, user_id: int, payload: ListMoveRequest) -> ListMoveOut:
    """Reorder a list within its board using contiguous 0..N-1 positions."""
    board_list, _ = verify_list_role(db, list_id, user_id, EDIT_ROLES)
    lists = _get_ordered_board_lists(db, board_list.board_id)
    remaining = [lst for lst in lists if lst.id != board_list.id]
    insert_at_clamped_position(remaining, board_list, payload.position)
    db.commit()
    db.refresh(board_list)
    return ListMoveOut.model_validate(board_list)


def delete_list(db: Session, list_id: int, user_id: int) -> None:
    """Delete a list and re-index remaining lists on the board (owner/member)."""
    board_list, _ = verify_list_role(db, list_id, user_id, EDIT_ROLES)
    board_id = board_list.board_id
    db.delete(board_list)
    db.flush()

    remaining = _get_ordered_board_lists(db, board_id)
    reindex_positions(remaining)
    db.commit()
