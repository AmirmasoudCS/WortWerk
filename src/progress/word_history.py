from datetime import datetime

from src.progress.srs import INTERVAL_DAYS
from src.progress.word_list import days_until_due, word_status

HISTORY_LIMIT = 50
MAX_BOX = len(INTERVAL_DAYS) - 1

ISO_FORMAT = "%Y-%m-%dT%H:%M:%SZ"


def build_word_history(
    word,
    attempts,
    stats: dict | None,
    state: dict | None,
    now: datetime,
    max_response_ms: int,
    limit: int = HISTORY_LIMIT,
) -> dict:
    """Describe one user's answers to one word and its review schedule.

    The attempts must be ordered newest first. Only the latest answers
    are listed, but the numbers cover all of them. Times are UTC in ISO
    format, so a browser can show them in the user's own time zone.
    Answers slower than max_response_ms are left out of the average,
    like in the profile statistics.
    """

    answers = [
        {
            "chosen_article": attempt["chosen_article"],
            "is_correct": bool(attempt["is_correct"]),
            "response_ms": attempt["response_ms"],
            "answered_at": _to_iso(attempt["created_at"]),
        }
        for attempt in attempts[:limit]
    ]

    counted = [
        attempt["response_ms"]
        for attempt in attempts
        if attempt["response_ms"] is not None
        and attempt["response_ms"] <= max_response_ms
    ]

    return {
        "word_id": word["id"],
        "german": word["german"],
        "article": word["article"],
        "level": word["level"],
        "status": word_status(stats),
        "attempts": stats["attempts"] if stats else 0,
        "correct": stats["correct"] if stats else 0,
        "avg_response_ms": round(sum(counted) / len(counted)) if counted else None,
        "box": state["box"] if state else None,
        "max_box": MAX_BOX,
        "due_in_days": days_until_due(state, now),
        "due_at": state["due_at"].strftime(ISO_FORMAT) if state else None,
        "answers": answers,
    }


def _to_iso(timestamp: str) -> str:
    """Turn a database timestamp (UTC) into an ISO time with a Z."""

    return timestamp.replace(" ", "T") + "Z"