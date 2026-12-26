from datetime import datetime, timedelta

from src.progress.srs import INTERVAL_DAYS, TIMESTAMP_FORMAT, apply_answer, build_schedule

START = datetime(2026, 1, 1, 12, 0, 0)
MAX_BOX = len(INTERVAL_DAYS) - 1


def attempt(word_id: int, is_correct: bool, when: datetime) -> dict:
    """Build one answer record like the ones stored in the database."""

    return {
        "word_id": word_id,
        "is_correct": int(is_correct),
        "created_at": when.strftime(TIMESTAMP_FORMAT),
    }


# ---------- the FSRS schedule used by the app ----------


def test_no_attempts_gives_empty_schedule():
    assert build_schedule([]) == {}


def test_first_correct_answer_is_reviewed_in_a_couple_of_days():
    """A new word answered correctly is not due for a while."""

    schedule = build_schedule([attempt(1, True, START)])

    assert schedule[1]["box"] == 1
    assert timedelta(days=1) < schedule[1]["due_at"] - START < timedelta(days=4)


def test_first_wrong_answer_is_due_immediately():
    """A new word answered wrongly stays due."""

    schedule = build_schedule([attempt(1, False, START)])

    assert schedule[1]["box"] == 0
    assert schedule[1]["due_at"] == START


def test_a_review_that_was_due_lengthens_the_interval():
    """Remembering a word at its due time pushes the next review further away."""

    first = build_schedule([attempt(1, True, START)])[1]
    second = build_schedule([attempt(1, True, START), attempt(1, True, first["due_at"])])[1]

    assert second["box"] > first["box"]
    assert second["due_at"] - first["due_at"] > first["due_at"] - START


def test_extra_practice_does_not_bring_the_review_closer():
    """Answering early never makes a word due sooner."""

    once = build_schedule([attempt(1, True, START)])[1]
    early = build_schedule(
        [attempt(1, True, START), attempt(1, True, START + timedelta(hours=1))]
    )[1]

    assert early["due_at"] >= once["due_at"]


def test_wrong_answer_lowers_the_stage_and_makes_the_word_due():
    """A mistake after good reviews shrinks the memory and the word is due right away."""

    day_two = START + timedelta(days=2)
    day_twenty = START + timedelta(days=20)
    good = [attempt(1, True, START), attempt(1, True, day_two)]
    before = build_schedule(good)[1]
    schedule = build_schedule(good + [attempt(1, False, day_twenty)])

    assert schedule[1]["box"] < before["box"]
    assert schedule[1]["due_at"] == day_twenty


def test_the_schedule_is_always_the_same_for_the_same_history():
    """No random fuzzing: replaying gives exactly the same dates."""

    history = [attempt(1, number % 3 != 0, START + timedelta(days=number)) for number in range(8)]

    assert build_schedule(history) == build_schedule(history)


def test_words_are_scheduled_separately():
    """Each word has its own card."""

    schedule = build_schedule([attempt(1, True, START), attempt(2, False, START)])

    assert schedule[1]["box"] == 1 and schedule[2]["box"] == 0


# ---------- the original box schedule (only used for old answers) ----------


def test_original_schedule_first_correct_answer_moves_to_box_one():
    state = apply_answer(None, START, True)

    assert state["box"] == 1
    assert state["due_at"] == START + timedelta(days=INTERVAL_DAYS[1])


def test_original_schedule_moves_up_only_when_due():
    state = apply_answer(None, START, True)
    early = apply_answer(state, START + timedelta(hours=1), True)
    due = apply_answer(state, state["due_at"], True)

    assert early == state
    assert due["box"] == 2
    assert due["due_at"] == state["due_at"] + timedelta(days=INTERVAL_DAYS[2])


def test_original_schedule_wrong_answer_resets_the_word():
    state = apply_answer(apply_answer(None, START, True), START + timedelta(days=1), True)
    state = apply_answer(state, START + timedelta(days=4), False)

    assert state["box"] == 0
    assert state["due_at"] == START + timedelta(days=4)