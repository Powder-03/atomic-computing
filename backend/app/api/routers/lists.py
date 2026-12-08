from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models import User
from app.schemas import ListCreate, ListMoveOut, ListMoveRequest, ListOut, ListSummaryOut, ListUpdate
from app.services.list_service import create_list, delete_list, move_list, rename_list

router = APIRouter(tags=["lists"])


@router.post("/boards/{board_id}/lists", response_model=ListOut, status_code=status.HTTP_201_CREATED)
def post_list(
    board_id: int,
    payload: ListCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ListOut:
    """Create a new list on a board (owner/member)."""
    return create_list(db, board_id, current_user.id, payload)


@router.patch("/lists/{list_id}", response_model=ListSummaryOut)
def patch_list(
    list_id: int,
    payload: ListUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ListSummaryOut:
    """Rename a list (owner/member)."""
    return rename_list(db, list_id, current_user.id, payload)


@router.patch("/lists/{list_id}/move", response_model=ListMoveOut)
def patch_list_move(
    list_id: int,
    payload: ListMoveRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ListMoveOut:
    """Reorder a list within its board (owner/member)."""
    return move_list(db, list_id, current_user.id, payload)


@router.delete("/lists/{list_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_list_route(
    list_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    """Delete a list and its cards (owner/member)."""
    delete_list(db, list_id, current_user.id)
