from datetime import datetime, timedelta

import pytest

from src.progress.fsrs_schedule import card_due, review
from src.progress.repository import MAX_COUNTED_RESPONSE_MS, WordNotFoundError
from src.progress.word_history import HISTORY_LIMIT, MAX_BOX, build_word_history
from tests.helpers import add_attempt, timestamp_ago

NOW = datetime(2026, 12, 10, 12, 0, 0)

WORD = {"id": 1, "german": "Hund", "article": "der", "level": "A1"}


def attempt(chosen="der", correct=True, ms=2000, created="2026-12-10 10:00:00"):
    return {
        "chosen_article": chosen,
        "is_correct": int(correct),
        "response_ms": ms,
        "created_at": created,
    }


def stats(attempts: int, correct: int, mastered: bool = False) -> dict:
    return {
        "attempts": attempts,
        "correct": correct,
        "recent": [],
        "mastered": mastered,
    }


def history(attempts=(), stats_=None, state=None, **options):
    return build_word_history(
        WORD,
        list(attempts),
        stats_,
        state,
        NOW,
        MAX_COUNTED_RESPONSE_MS,
        **options,
    )


def test_word_without_answers():
    result = history()

    assert result["german"] == "Hund"
    assert result["article"] == "der"
    assert result["level"] == "A1"
    assert result["status"] == "new"
    assert result["attempts"] == 0
    assert result["correct"] == 0
    assert result["answers"] == []
    assert result["avg_response_ms"] is None
    assert result["box"] is None
    assert result["due_in_days"] is None
    assert result["due_at"] is None
    assert result["max_box"] == MAX_BOX


def test_answers_keep_their_order_and_get_iso_times():
    result = history(
        [
            attempt("der", True, 1500, "2026-12-10 10:00:00"),
            attempt("die", False, None, "2026-12-09 08:30:05"),
        ],
        stats(2, 1),
    )

    assert result["answers"] == [
        {
            "chosen_article": "der",
            "is_correct": True,
            "response_ms": 1500,
            "answered_at": "2026-12-10T10:00:00Z",
        },
        {
            "chosen_article": "die",
            "is_correct": False,
            "response_ms": None,
            "answered_at": "2026-12-09T08:30:05Z",
        },
    ]


def test_numbers_and_status_come_from_the_statistics():
    result = history([attempt()], stats(4, 3, mastered=True))

    assert result["status"] == "mastered"
    assert result["attempts"] == 4
    assert result["correct"] == 3


def test_only_the_latest_answers_are_listed():
    attempts = [attempt() for _ in range(HISTORY_LIMIT + 10)]

    result = history(attempts, stats(len(attempts), len(attempts)))

    assert len(result["answers"]) == HISTORY_LIMIT
    assert result["attempts"] == HISTORY_LIMIT + 10


def test_the_limit_can_be_changed():
    result = history([attempt(), attempt(), attempt()], stats(3, 3), limit=2)

    assert len(result["answers"]) == 2


def test_average_ignores_missing_and_very_slow_answers():
    result = history(
        [
            attempt(ms=2000),
            attempt(ms=4000),
            attempt(ms=None),
            attempt(ms=MAX_COUNTED_RESPONSE_MS + 1),
        ],
        stats(4, 4),
    )

    assert result["avg_response_ms"] == 3000


def test_average_covers_answers_beyond_the_list_limit():
    attempts = [attempt(ms=1000)] * 2 + [attempt(ms=4000)] * 2

    result = history(attempts, stats(4, 4), limit=1)

    assert len(result["answers"]) == 1
    assert result["avg_response_ms"] == 2500


def test_schedule_is_reported_with_the_due_date():
    state = {"box": 3, "due_at": NOW + timedelta(days=7)}

    result = history([attempt()], stats(3, 3), state)

    assert result["box"] == 3
    assert result["due_in_days"] == 7
    assert result["due_at"] == "2026-12-17T12:00:00Z"


def test_word_that_is_due_now():
    state = {"box": 0, "due_at": NOW - timedelta(hours=2)}

    result = history([attempt(correct=False)], stats(1, 0), state)

    assert result["box"] == 0
    assert result["due_in_days"] == 0


def test_repository_history_of_an_unanswered_word(progress, words, user_id):
    result = progress.get_word_history(user_id, words["Hund"])

    assert result["german"] == "Hund"
    assert result["status"] == "new"
    assert result["answers"] == []


def test_repository_history_lists_the_newest_answer_first(
    db,
    progress,
    words,
    user_id,
):
    add_attempt(db, user_id, words["Hund"], False, timestamp_ago(days=3), 4000)
    add_attempt(db, user_id, words["Hund"], True, timestamp_ago(days=2), 2000)
    add_attempt(db, user_id, words["Hund"], True, timestamp_ago(days=1), 3000)

    result = progress.get_word_history(user_id, words["Hund"])

    assert [answer["is_correct"] for answer in result["answers"]] == [True, True, False]
    assert result["answers"][0]["answered_at"] > result["answers"][2]["answered_at"]
    assert result["attempts"] == 3
    assert result["correct"] == 2
    assert result["status"] == "weak"
    assert result["avg_response_ms"] == 3000


def test_repository_history_has_the_review_schedule(db, progress, words, user_id):
    add_attempt(db, user_id, words["Katze"], True, timestamp_ago(days=5))
    add_attempt(db, user_id, words["Katze"], True, timestamp_ago(days=2))

    result = progress.get_word_history(user_id, words["Katze"])

    assert result["box"] == 3
    assert result["due_in_days"] == 12
    assert result["due_at"].endswith("Z")


def test_repository_history_of_an_unknown_word(progress, user_id):
    with pytest.raises(WordNotFoundError):
        progress.get_word_history(user_id, 999)


def test_repository_history_only_has_the_answers_of_that_user_and_word(
    db,
    progress,
    words,
    user_id,
    other_user_id,
):
    add_attempt(db, user_id, words["Hund"], True)
    add_attempt(db, user_id, words["Katze"], True)
    add_attempt(db, other_user_id, words["Hund"], False)

    result = progress.get_word_history(user_id, words["Hund"])

    assert len(result["answers"]) == 1
    assert result["answers"][0]["is_correct"] is True
    assert progress.get_word_history(other_user_id, words["Katze"])["answers"] == []


def test_memory_numbers_come_from_the_review_card():
    """Stability, difficulty and the chance of remembering are reported."""

    card = review(None, 1, NOW - timedelta(days=1), True)
    state = {"box": 1, "due_at": card_due(card), "card": card}
    result = history(state=state)

    assert result["stability_days"] == round(card["stability"], 1)
    assert 1 <= result["difficulty"] <= 10
    assert 0.9 < result["recall_now"] < 1.0


def test_memory_numbers_are_empty_without_a_card():
    """A word that was never answered has no memory numbers."""

    result = history()

    assert result["stability_days"] is None
    assert result["difficulty"] is None
    assert result["recall_now"] is None


def test_recall_falls_the_longer_the_word_is_left(db, progress, words, user_id):
    """A word answered long ago is less likely to be remembered than a fresh one."""

    add_attempt(db, user_id, words["Katze"], True, timestamp_ago(days=1))
    add_attempt(db, user_id, words["Hund"], True, timestamp_ago(days=30))

    fresh = progress.get_word_history(user_id, words["Katze"])
    old = progress.get_word_history(user_id, words["Hund"])

    assert old["recall_now"] < fresh["recall_now"]