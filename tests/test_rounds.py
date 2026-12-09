import pytest

from src.progress.repository import InvalidRoundError


def test_round_is_saved(progress, user_id):
    """A finished round appears in the history."""

    progress.record_round(user_id, "regular", 10, 8, 52000)

    history = progress.get_round_history(user_id)

    assert history["rounds_played"] == 1
    assert history["recent"][0]["correct"] == 8
    assert history["recent"][0]["total"] == 10
    assert history["recent"][0]["duration_ms"] == 52000
    assert history["recent"][0]["mode"] == "regular"


def test_history_is_empty_for_new_user(progress, user_id):
    history = progress.get_round_history(user_id)

    assert history == {"rounds_played": 0, "recent": [], "best": []}


@pytest.mark.parametrize(
    "mode, total, correct, duration_ms",
    [
        ("bogus", 10, 5, 1000),
        ("regular", 0, 0, 1000),
        ("regular", 10, 11, 1000),
        ("regular", 10, -1, 1000),
        ("regular", 10, 5, -1),
    ],
)
def test_invalid_rounds_are_rejected(progress, user_id, mode, total, correct, duration_ms):
    """Impossible scores and times are refused."""

    with pytest.raises(InvalidRoundError):
        progress.record_round(user_id, mode, total, correct, duration_ms)


def test_best_round_prefers_score_then_speed(progress, user_id):
    """Per round size: highest score first, fastest time as the tie-break."""

    progress.record_round(user_id, "regular", 10, 8, 30000)
    progress.record_round(user_id, "regular", 10, 9, 61000)
    progress.record_round(user_id, "regular", 10, 9, 48000)
    progress.record_round(user_id, "regular", 5, 5, 20000)

    best = progress.get_round_history(user_id)["best"]

    assert [(r["total"], r["correct"], r["duration_ms"]) for r in best] == [
        (5, 5, 20000),
        (10, 9, 48000),
    ]


def test_recent_rounds_are_newest_first_and_limited(progress, user_id):
    """The latest rounds come first, up to the limit."""

    for correct in range(1, 6):
        progress.record_round(user_id, "regular", 10, correct, 1000 * correct)

    history = progress.get_round_history(user_id, limit=3)

    assert history["rounds_played"] == 5
    assert [r["correct"] for r in history["recent"]] == [5, 4, 3]


def test_weak_rounds_are_recorded_with_their_mode(progress, user_id):
    progress.record_round(user_id, "weak", 3, 3, 9000)

    assert progress.get_round_history(user_id)["recent"][0]["mode"] == "weak"


def test_rounds_are_separate_per_user(progress, user_id, other_user_id):
    progress.record_round(user_id, "regular", 10, 8, 52000)

    assert progress.get_round_history(other_user_id)["rounds_played"] == 0