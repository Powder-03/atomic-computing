from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class CardCreate(BaseModel):
    """Payload for creating a new card in a list."""

    title: str = Field(..., min_length=1, max_length=200)
    description: str = Field(default="", max_length=5000)


class CardUpdate(BaseModel):
    """Payload for updating a card's title or description."""

    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=5000)


class CardMoveRequest(BaseModel):
    """Payload for moving a card within or across lists."""

    target_list_id: int
    position: int = Field(..., ge=0)


class CardOut(BaseModel):
    """Card representation."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    list_id: int
    title: str
    description: str
    position: int
    created_at: datetime
    updated_at: datetime


class CardMoveOut(BaseModel):
    """Response returned after moving a card."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    list_id: int
    position: int
