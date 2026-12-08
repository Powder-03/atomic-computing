from typing import Any

from fastapi import HTTPException, status


def require_non_blank(value: str, field_name: str) -> str:
    """Strip whitespace and raise 422 if the resulting string is empty."""
    cleaned = value.strip()
    if not cleaned:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"{field_name} cannot be blank",
        )
    return cleaned


def reindex_positions(items: list[Any]) -> None:
    """Assign contiguous 0..N-1 positions to ordered items."""
    for idx, item in enumerate(items):
        item.position = idx


def insert_at_clamped_position(items: list[Any], target: Any, position: int) -> None:
    """Insert target at a clamped [0, len(items)] index and reindex all items."""
    clamped = max(0, min(position, len(items)))
    items.insert(clamped, target)
    reindex_positions(items)
