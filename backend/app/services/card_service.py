from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import BoardList, Card
from app.models.user import utcnow
from app.schemas import CardCreate, CardMoveOut, CardMoveRequest, CardOut, CardUpdate
from app.services.common import insert_at_clamped_position, reindex_positions, require_non_blank
from app.services.permission_service import EDIT_ROLES, verify_card_role, verify_list_role


def _get_ordered_list_cards(db: Session, list_id: int) -> list[Card]:
    return list(
        db.scalars(
            select(Card)
            .where(Card.list_id == list_id)
            .order_by(Card.position.asc(), Card.id.asc())
        ).all()
    )


def create_card(db: Session, list_id: int, user_id: int, payload: CardCreate) -> CardOut:
    """Create a new card at the bottom of a list (owner/member)."""
    verify_list_role(db, list_id, user_id, EDIT_ROLES)
    title = require_non_blank(payload.title, "Card title")

    next_position = db.scalar(select(func.count(Card.id)).where(Card.list_id == list_id)) or 0
    card = Card(
        list_id=list_id,
        title=title,
        description=payload.description.strip(),
        position=next_position,
    )
    db.add(card)
    db.commit()
    db.refresh(card)
    return CardOut.model_validate(card)


def update_card(db: Session, card_id: int, user_id: int, payload: CardUpdate) -> CardOut:
    """Update a card's title or description (owner/member)."""
    card, _ = verify_card_role(db, card_id, user_id, EDIT_ROLES)

    if payload.title is not None:
        card.title = require_non_blank(payload.title, "Card title")
    if payload.description is not None:
        card.description = payload.description.strip()

    card.updated_at = utcnow()
    db.commit()
    db.refresh(card)
    return CardOut.model_validate(card)


def move_card(db: Session, card_id: int, user_id: int, payload: CardMoveRequest) -> CardMoveOut:
    """Move a card within its list or across lists on the same board."""
    card, _ = verify_card_role(db, card_id, user_id, EDIT_ROLES)

    target_list = db.get(BoardList, payload.target_list_id)
    if target_list is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Target list not found")
    if target_list.board_id != card.board_list.board_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot move card to a list on a different board",
        )

    source_list_id = card.list_id
    if source_list_id == target_list.id:
        cards = [c for c in _get_ordered_list_cards(db, source_list_id) if c.id != card.id]
        insert_at_clamped_position(cards, card, payload.position)
    else:
        source_cards = [c for c in _get_ordered_list_cards(db, source_list_id) if c.id != card.id]
        reindex_positions(source_cards)

        target_cards = _get_ordered_list_cards(db, target_list.id)
        card.list_id = target_list.id
        insert_at_clamped_position(target_cards, card, payload.position)

    card.updated_at = utcnow()
    db.commit()
    db.refresh(card)
    return CardMoveOut.model_validate(card)


def delete_card(db: Session, card_id: int, user_id: int) -> None:
    """Delete a card and re-index remaining cards in its list (owner/member)."""
    card, _ = verify_card_role(db, card_id, user_id, EDIT_ROLES)
    list_id = card.list_id
    db.delete(card)
    db.flush()

    remaining = _get_ordered_list_cards(db, list_id)
    reindex_positions(remaining)
    db.commit()
