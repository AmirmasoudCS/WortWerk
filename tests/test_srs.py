from datetime import datetime, timedelta

from src.progress.srs import INTERVAL_DAYS, TIMESTAMP_FORMAT, build_schedule

START = datetime(2026, 1, 1, 12, 0, 0)
MAX_BOX = len(INTERVAL_DAYS) - 1


def attempt(word_id: int, is_correct: bool, when: datetime) -> dict:
    """Build one answer record like the ones stored in the database."""

    return {
        "word_id": word_id,
        "is_correct": int(is_correct),
        "created_at": when.strftime(TIMESTAMP_FORMAT),
    }


def test_no_attempts_gives_empty_schedule():
    assert build_schedule([]) == {}


def test_first_correct_answer_moves_to_box_one():
    """A new word answered correctly is reviewed the next day."""

    schedule = build_schedule([attempt(1, True, START)])

    assert schedule[1]["box"] == 1
    assert schedule[1]["due_at"] == START + timedelta(days=INTERVAL_DAYS[1])


def test_first_wrong_answer_is_due_immediately():
    """A new word answered wrongly stays due."""

    schedule = build_schedule([attempt(1, False, START)])

    assert schedule[1]["box"] == 0
    assert schedule[1]["due_at"] == START


def test_correct_answer_when_due_moves_up():
    """A review that was due advances the word one box."""

    due = START + timedelta(days=INTERVAL_DAYS[1])
    schedule = build_schedule(
        [attempt(1, True, START), attempt(1, True, due)]
    )

    assert schedule[1]["box"] == 2
    assert schedule[1]["due_at"] == due + timedelta(days=INTERVAL_DAYS[2])


def test_extra_practice_does_not_move_word_or_delay_review():
    """Answering early neither promotes the word nor postpones its review."""

    schedule = build_schedule(
        [
            attempt(1, True, START),
            attempt(1, True, START + timedelta(hours=1)),
            attempt(1, True, START + timedelta(hours=2)),
        ]
    )

    assert schedule[1]["box"] == 1
    assert schedule[1]["due_at"] == START + timedelta(days=INTERVAL_DAYS[1])


def test_wrong_answer_resets_the_word():
    """A mistake sends the word back to box 0, due right away."""

    day_one = START + timedelta(days=1)
    day_four = day_one + timedelta(days=INTERVAL_DAYS[2])
    schedule = build_schedule(
        [
            attempt(1, True, START),
            attempt(1, True, day_one),
            attempt(1, False, day_four),
        ]
    )

    assert schedule[1]["box"] == 0
    assert schedule[1]["due_at"] == day_four


def test_wrong_answer_during_extra_practice_still_resets():
    """Mistakes count even when the word was not due yet."""

    schedule = build_schedule(
        [
            attempt(1, True, START),
            attempt(1, False, START + timedelta(hours=1)),
        ]
    )

    assert schedule[1]["box"] == 0


def test_box_never_exceeds_the_last_interval():
    """Perfect reviews stop at the longest interval."""

    attempts = []
    when = START

    for _ in range(len(INTERVAL_DAYS) + 5):
        attempts.append(attempt(1, True, when))
        when += timedelta(days=INTERVAL_DAYS[min(len(attempts), MAX_BOX)])

    schedule = build_schedule(attempts)

    assert schedule[1]["box"] == MAX_BOX


def test_words_are_scheduled_independently():
    """Each word keeps its own state."""

    schedule = build_schedule(
        [
            attempt(1, True, START),
            attempt(2, False, START),
        ]
    )

    assert schedule[1]["box"] == 1
    assert schedule[2]["box"] == 0