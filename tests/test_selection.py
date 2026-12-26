import random

import pytest

from datetime import timedelta

from src.progress.fsrs_schedule import card_due, review
from src.progress.selection import get_review_overview, select_questions
from src.progress.srs import TIMESTAMP_FORMAT, utc_now
from src.vocabulary.repository import InvalidLevelError
from tests.helpers import add_attempt, timestamp_ago


@pytest.fixture(autouse=True)
def fixed_random():
    """Make the shuffling in the selection predictable."""

    random.seed(1234)


def ids_of(questions) -> set[int]:
    return {question["id"] for question in questions}


def test_empty_vocabulary_gives_no_questions(vocabulary, progress, user_id):
    assert select_questions(vocabulary, progress, user_id, 5) == []


def test_new_user_gets_distinct_words(vocabulary, progress, words, user_id):
    """A user with no history gets new words, each only once."""

    questions = select_questions(vocabulary, progress, user_id, 5)

    assert len(questions) == 5
    assert len(ids_of(questions)) == 5
    assert ids_of(questions) <= set(words.values())


def test_questions_contain_only_what_the_quiz_needs(vocabulary, progress, words, user_id):
    """Answers and translations never leave the selection."""

    question = select_questions(vocabulary, progress, user_id, 1)[0]

    assert set(question) == {"id", "german", "level"}


def test_count_is_capped_by_vocabulary_size(vocabulary, progress, words, user_id):
    questions = select_questions(vocabulary, progress, user_id, 50)

    assert ids_of(questions) == set(words.values())


def test_due_words_are_always_included(vocabulary, progress, db, words, user_id):
    """Words that are due are chosen before new ones."""

    for german in ("Katze", "Tisch"):
        add_attempt(db, user_id, words[german], False, timestamp_ago(days=1))

    for _ in range(10):
        questions = select_questions(vocabulary, progress, user_id, 4)

        assert {words["Katze"], words["Tisch"]} <= ids_of(questions)
        assert len(questions) == 4


def test_new_words_keep_coming_during_a_review_backlog(vocabulary, progress, db, words, user_id):
    """With many reviews waiting, a quarter of the round is still new words."""

    new_words = {words["Freiheit"], words["Mädchen"]}

    for word_id in set(words.values()) - new_words:
        add_attempt(db, user_id, word_id, False, timestamp_ago(days=1))

    questions = select_questions(vocabulary, progress, user_id, 4)
    chosen = ids_of(questions)

    assert len(chosen & new_words) == 1
    assert len(chosen - new_words) == 3


def add_on_time_reviews(db, user_id: int, word_id: int, reviews: int, overdue_days: int) -> None:
    """Answer a word correctly at each due date, so that it is now overdue by the given days."""

    card, moment, times = None, utc_now() - timedelta(days=400), []

    for _ in range(reviews):
        times.append(moment)
        card = review(card, word_id, moment, True)
        moment = card_due(card)

    shift = utc_now() - timedelta(days=overdue_days) - times[-1] - (card_due(card) - times[-1])

    for moment in times:
        add_attempt(db, user_id, word_id, True, (moment + shift).strftime(TIMESTAMP_FORMAT))


def test_the_word_most_likely_forgotten_comes_first(vocabulary, progress, db, words, user_id):
    """A fragile word wins over a stable one that is merely more overdue."""

    stable, fragile = words["Hund"], words["Katze"]
    add_on_time_reviews(db, user_id, stable, reviews=5, overdue_days=3)
    add_attempt(db, user_id, fragile, True, timestamp_ago(days=3))

    schedule = progress.get_schedule(user_id)

    assert schedule[stable]["due_at"] < schedule[fragile]["due_at"]

    questions = select_questions(vocabulary, progress, user_id, 1)

    assert ids_of(questions) == {fragile}


def test_upcoming_words_fill_a_round_when_nothing_is_due(vocabulary, progress, db, words, user_id):
    """Even when nothing is due, a round is never empty."""

    for word_id in words.values():
        add_attempt(db, user_id, word_id, True, timestamp_ago())

    questions = select_questions(vocabulary, progress, user_id, 5)

    assert len(questions) == 5
    assert len(ids_of(questions)) == 5


def test_levels_filter_the_words(vocabulary, progress, words, user_id):
    questions = select_questions(vocabulary, progress, user_id, 10, ["A2"])

    assert {question["german"] for question in questions} == {"Lampe", "Buch"}


def test_invalid_level_is_rejected(vocabulary, progress, words, user_id):
    with pytest.raises(InvalidLevelError):
        select_questions(vocabulary, progress, user_id, 5, ["Z9"])


def test_weak_mode_only_returns_unrecovered_mistakes(vocabulary, progress, db, words, user_id):
    """Weak rounds contain missed words that are not yet mastered."""

    add_attempt(db, user_id, words["Katze"], False, timestamp_ago(days=2))

    # Missed once, then answered correctly three times: recovered.
    add_attempt(db, user_id, words["Hund"], False, timestamp_ago(days=5))

    for days in (4, 3, 2):
        add_attempt(db, user_id, words["Hund"], True, timestamp_ago(days=days))

    # Missed, then correct only once: still weak.
    add_attempt(db, user_id, words["Tisch"], False, timestamp_ago(days=3))
    add_attempt(db, user_id, words["Tisch"], True, timestamp_ago(days=2))

    # Never missed: not weak.
    add_attempt(db, user_id, words["Haus"], True, timestamp_ago(days=2))

    questions = select_questions(vocabulary, progress, user_id, 10, mode="weak")

    assert {question["german"] for question in questions} == {"Katze", "Tisch"}


def test_weak_mode_is_empty_without_mistakes(vocabulary, progress, words, user_id):
    assert select_questions(vocabulary, progress, user_id, 10, mode="weak") == []


def test_weak_mode_respects_the_count(vocabulary, progress, db, words, user_id):
    for german in ("Katze", "Tisch", "Haus"):
        add_attempt(db, user_id, words[german], False, timestamp_ago(days=1))

    assert len(select_questions(vocabulary, progress, user_id, 2, mode="weak")) == 2


def test_overview_for_new_user(vocabulary, progress, words, user_id):
    overview = get_review_overview(vocabulary, progress, user_id)

    assert overview == {"due": 0, "new": len(words), "weak": 0, "total": len(words)}


def test_overview_counts_due_new_and_weak(vocabulary, progress, db, words, user_id):
    add_attempt(db, user_id, words["Katze"], False, timestamp_ago(days=1))
    add_attempt(db, user_id, words["Hund"], True, timestamp_ago())

    overview = get_review_overview(vocabulary, progress, user_id)

    assert overview["due"] == 1
    assert overview["weak"] == 1
    assert overview["new"] == len(words) - 2
    assert overview["total"] == len(words)


def test_overview_respects_levels(vocabulary, progress, words, user_id):
    overview = get_review_overview(vocabulary, progress, user_id, ["A2"])

    assert overview["total"] == 2
    assert overview["new"] == 2


def test_selection_is_separate_per_user(vocabulary, progress, db, words, user_id, other_user_id):
    """Another user's mistakes do not make words weak or due for me."""

    add_attempt(db, other_user_id, words["Katze"], False, timestamp_ago(days=1))

    assert select_questions(vocabulary, progress, user_id, 10, mode="weak") == []
    assert get_review_overview(vocabulary, progress, user_id)["due"] == 0