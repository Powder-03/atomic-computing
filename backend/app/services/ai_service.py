import json
import logging

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import settings
from app.models import Board, BoardList
from app.models.user import utcnow
from app.schemas import AISummaryOut
from app.services.permission_service import ALL_ROLES, EDIT_ROLES, verify_board_role

logger = logging.getLogger(__name__)


def _build_scoped_board_payload(board: Board) -> dict:
    """Build a strictly board-scoped payload excluding user/member data."""
    return {
        "board_title": board.title,
        "lists": [
            {
                "title": lst.title,
                "cards": [
                    {
                        "title": card.title,
                        "description": card.description[:300],
                    }
                    for card in lst.cards
                ],
            }
            for lst in board.lists
        ],
    }


def _generate_fallback_summary(board: Board) -> str:
    """Create a deterministic markdown summary from board lists and cards."""
    total_lists = len(board.lists)
    total_cards = sum(len(lst.cards) for lst in board.lists)

    if total_cards == 0:
        return (
            f"### Overview\n"
            f"**{board.title}** currently has **{total_lists} lists** and **0 cards**.\n\n"
            f"### Recommended Next Steps\n"
            f"1. Add cards to capture upcoming tasks and milestones."
        )

    progress_lines = []
    for lst in board.lists:
        card_titles = ", ".join(card.title for card in lst.cards[:4])
        if len(lst.cards) > 4:
            card_titles += f", +{len(lst.cards) - 4} more"
        detail = card_titles if card_titles else "No cards yet"
        progress_lines.append(f"- **{lst.title} ({len(lst.cards)} cards):** {detail}")

    first_non_empty = next((lst for lst in board.lists if lst.cards), None)
    next_steps = []
    if first_non_empty is not None:
        next_steps.append(
            f"1. Focus on **{first_non_empty.cards[0].title}** in **{first_non_empty.title}**."
        )
    if total_lists >= 2:
        next_steps.append(
            f"2. Review active items across lists to keep work flowing toward **{board.lists[-1].title}**."
        )

    return (
        f"### Overview\n"
        f"**{board.title}** tracks **{total_cards} cards** across **{total_lists} lists**.\n\n"
        f"### Progress by List\n"
        + "\n".join(progress_lines)
        + "\n\n### Recommended Next Steps\n"
        + "\n".join(next_steps)
    )


def _call_llm_summary(board_payload: dict) -> str | None:
    """Call OpenAI-compatible chat completions API with a strict 10s timeout."""
    if not settings.llm_api_key:
        return None

    url = f"{settings.llm_base_url.rstrip('/')}/chat/completions"
    headers = {
        "Authorization": f"Bearer {settings.llm_api_key}",
        "Content-Type": "application/json",
    }
    body = {
        "model": settings.llm_model,
        "temperature": 0.3,
        "max_tokens": 450,
        "messages": [
            {
                "role": "system",
                "content": (
                    "You are a concise project management assistant. Summarize the Kanban board "
                    "using ONLY the provided JSON. Format with three markdown headings: "
                    "'### Overview', '### Progress by List', and '### Recommended Next Steps'."
                ),
            },
            {
                "role": "user",
                "content": json.dumps(board_payload),
            },
        ],
    }

    try:
        with httpx.Client(timeout=10.0) as client:
            response = client.post(url, headers=headers, json=body)
            response.raise_for_status()
            data = response.json()
            content = data["choices"][0]["message"]["content"]
            if isinstance(content, str) and content.strip():
                return content.strip()
            return None
    except (httpx.RequestError, httpx.HTTPStatusError, ValueError, KeyError, IndexError) as exc:
        logger.warning("LLM summary call failed, falling back to deterministic summary: %s", exc)
        return None


def get_cached_summary(db: Session, board_id: int, user_id: int) -> AISummaryOut:
    """Return the latest cached AI summary for any board member (including viewers)."""
    board, _ = verify_board_role(db, board_id, user_id, ALL_ROLES)
    return AISummaryOut(
        board_id=board.id,
        summary=board.ai_summary,
        updated_at=board.ai_summary_updated_at,
        source="cached",
    )


def generate_board_summary(db: Session, board_id: int, user_id: int) -> AISummaryOut:
    """Generate and cache a new AI summary for a board (owner/member only)."""
    verify_board_role(db, board_id, user_id, EDIT_ROLES)

    board = db.scalar(
        select(Board)
        .options(selectinload(Board.lists).selectinload(BoardList.cards))
        .where(Board.id == board_id)
    )
    assert board is not None

    scoped_payload = _build_scoped_board_payload(board)
    llm_text = _call_llm_summary(scoped_payload)

    if llm_text is not None:
        summary_text = llm_text
        source = "llm"
    else:
        summary_text = _generate_fallback_summary(board)
        source = "fallback"

    now = utcnow()
    board.ai_summary = summary_text
    board.ai_summary_updated_at = now
    db.commit()

    return AISummaryOut(
        board_id=board.id,
        summary=summary_text,
        updated_at=now,
        source=source,
    )
