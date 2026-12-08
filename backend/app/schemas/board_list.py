from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.card import CardOut


class ListCreate(BaseModel):
    """Payload for creating a new list on a board."""

    title: str = Field(..., min_length=1, max_length=120)


class ListUpdate(BaseModel):
    """Payload for renaming a list."""

    title: str = Field(..., min_length=1, max_length=120)


class ListMoveRequest(BaseModel):
    """Payload for reordering a list within its board."""

    position: int = Field(..., ge=0)


class ListOut(BaseModel):
    """List representation including ordered cards."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    board_id: int
    title: str
    position: int
    created_at: datetime
    cards: list[CardOut] = []


class ListSummaryOut(BaseModel):
    """Lightweight list representation without nested cards."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    board_id: int
    title: str
    position: int


class ListMoveOut(BaseModel):
    """Response returned after reordering a list."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    position: int
