from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.schemas.board_list import ListOut

BoardRole = Literal["owner", "member", "viewer"]


class BoardCreate(BaseModel):
    """Payload for creating a new board."""

    title: str = Field(..., min_length=1, max_length=120)


class BoardUpdate(BaseModel):
    """Payload for renaming a board."""

    title: str = Field(..., min_length=1, max_length=120)


class BoardSummaryItemOut(BaseModel):
    """Board item returned in the user's board list."""

    id: int
    title: str
    role: BoardRole
    created_at: datetime


class BoardRenameOut(BaseModel):
    """Response returned after renaming a board."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str


class BoardDetailOut(BaseModel):
    """Full board view including role, cached AI summary, lists, and cards."""

    id: int
    title: str
    role: BoardRole
    ai_summary: str | None = None
    ai_summary_updated_at: datetime | None = None
    created_at: datetime
    lists: list[ListOut] = []


class MemberInviteRequest(BaseModel):
    """Payload for adding an existing user to a board."""

    email: EmailStr
    role: BoardRole = "member"


class MemberRoleUpdate(BaseModel):
    """Payload for changing a board member's role."""

    role: BoardRole


class MemberOut(BaseModel):
    """Board member details."""

    user_id: int
    email: str
    name: str
    role: BoardRole


class AISummaryOut(BaseModel):
    """AI board summary response."""

    board_id: int
    summary: str | None
    updated_at: datetime | None
    source: Literal["cached", "llm", "fallback"]
