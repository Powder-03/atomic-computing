from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models import User
from app.schemas import CardCreate, CardMoveOut, CardMoveRequest, CardOut, CardUpdate
from app.services.card_service import create_card, delete_card, move_card, update_card

router = APIRouter(tags=["cards"])


@router.post("/lists/{list_id}/cards", response_model=CardOut, status_code=status.HTTP_201_CREATED)
def post_card(
    list_id: int,
    payload: CardCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CardOut:
    """Create a new card inside a list (owner/member)."""
    return create_card(db, list_id, current_user.id, payload)


@router.patch("/cards/{card_id}", response_model=CardOut)
def patch_card(
    card_id: int,
    payload: CardUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CardOut:
    """Edit a card's title or description (owner/member)."""
    return update_card(db, card_id, current_user.id, payload)


@router.patch("/cards/{card_id}/move", response_model=CardMoveOut)
def patch_card_move(
    card_id: int,
    payload: CardMoveRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CardMoveOut:
    """Drag-and-drop move a card within a list or across lists (owner/member)."""
    return move_card(db, card_id, current_user.id, payload)


@router.delete("/cards/{card_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_card_route(
    card_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    """Delete a card (owner/member)."""
    delete_card(db, card_id, current_user.id)
