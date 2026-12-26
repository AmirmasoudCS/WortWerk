from datetime import datetime, timedelta

from src.progress.word_list import (
    WORD_STATUSES,
    build_word_list,
    days_until_due,
    word_status,
)
from tests.helpers import add_attempt, timestamp_ago

NOW = datetime(2026, 12, 10, 12, 0, 0)


def stats(attempts: int, correct: int, mastered: bool = False) -> dict:
    return {
        "attempts": attempts,
        "correct": correct,
        "recent": [],
        "mastered": mastered,
    }


def test_word_without_answers_is_new():
    assert word_status(None) == "new"


def test_word_answered_only_correctly_is_learning():
    assert word_status(stats(2, 2)) == "learning"


def test_word_with_a_wrong_answer_is_weak():
    assert word_status(stats(4, 1)) == "weak"


def test_word_with_a_wrong_answer_stays_weak_until_mastered():
    assert word_status(stats(3, 2)) == "weak"
    assert word_status(stats(4, 3, mastered=True)) == "mastered"


def test_mastered_word():
    assert word_status(stats(3, 3, mastered=True)) == "mastered"


def test_all_statuses_are_listed():
    assert set(WORD_STATUSES) == {"new", "learning", "weak", "mastered"}


def test_unanswered_word_has_no_due_date():
    assert days_until_due(None, NOW) is None


def test_word_that_is_due_now_or_overdue():
    assert days_until_due({"due_at": NOW}, NOW) == 0
    assert days_until_due({"due_at": NOW - timedelta(days=3)}, NOW) == 0


def test_part_of_a_day_counts_as_a_full_day():
    in_an_hour = {"due_at": NOW + timedelta(hours=1)}
    in_a_day = {"due_at": NOW + timedelta(days=1)}
    in_a_day_and_a_second = {"due_at": NOW + timedelta(days=1, seconds=1)}

    assert days_until_due(in_an_hour, NOW) == 1
    assert days_until_due(in_a_day, NOW) == 1
    assert days_until_due(in_a_day_and_a_second, NOW) == 2


def test_build_word_list_combines_words_and_progress():
    words = [
        {"id": 1, "german": "Hund", "article": "der", "level": "A1"},
        {"id": 2, "german": "Katze", "article": "die", "level": None},
    ]

    word_list = build_word_list(
        words,
        {1: stats(4, 3, mastered=True)},
        {1: {"box": 3, "due_at": NOW + timedelta(days=7)}},
        NOW,
    )

    assert word_list == [
        {
            "word_id": 1,
            "german": "Hund",
            "article": "der",
            "level": "A1",
            "status": "mastered",
            "attempts": 4,
            "correct": 3,
            "due_in_days": 7,
        },
        {
            "word_id": 2,
            "german": "Katze",
            "article": "die",
            "level": None,
            "status": "new",
            "attempts": 0,
            "correct": 0,
            "due_in_days": None,
        },
    ]


def test_repository_lists_every_word_as_new_for_a_new_user(progress, words, user_id):
    word_list = progress.get_word_list(user_id)

    assert [word["german"] for word in word_list] == list(words)
    assert {word["status"] for word in word_list} == {"new"}


def test_repository_word_list_has_article_and_level(progress, words, user_id):
    word_list = {word["german"]: word for word in progress.get_word_list(user_id)}

    assert word_list["Katze"]["article"] == "die"
    assert word_list["Lampe"]["level"] == "A2"
    assert word_list["Katze"]["word_id"] == words["Katze"]


def test_repository_word_list_follows_the_answers(db, progress, words, user_id):
    add_attempt(db, user_id, words["Hund"], False, timestamp_ago(days=1))
    add_attempt(db, user_id, words["Katze"], True, timestamp_ago(days=1))

    for _ in range(3):
        add_attempt(db, user_id, words["Haus"], True, timestamp_ago(days=1))

    add_attempt(db, user_id, words["Tisch"], False, timestamp_ago(days=3))

    for _ in range(3):
        add_attempt(db, user_id, words["Tisch"], True, timestamp_ago(days=2))

    word_list = {word["german"]: word for word in progress.get_word_list(user_id)}

    assert word_list["Hund"]["status"] == "weak"
    assert word_list["Katze"]["status"] == "learning"
    assert word_list["Haus"]["status"] == "mastered"
    assert word_list["Tisch"]["status"] == "mastered"
    assert word_list["Buch"]["status"] == "new"
    assert word_list["Haus"]["attempts"] == 3
    assert word_list["Hund"]["correct"] == 0


def test_repository_word_list_reports_days_until_due(db, progress, words, user_id):
    add_attempt(db, user_id, words["Hund"], False, timestamp_ago(days=1))
    add_attempt(db, user_id, words["Katze"], True, timestamp_ago(days=5))
    add_attempt(db, user_id, words["Katze"], True, timestamp_ago(days=2))

    word_list = {word["german"]: word for word in progress.get_word_list(user_id)}

    assert word_list["Hund"]["due_in_days"] == 0
    assert word_list["Katze"]["due_in_days"] == 12
    assert word_list["Buch"]["due_in_days"] is None


def test_repository_word_list_is_separate_for_each_user(
    db,
    progress,
    words,
    user_id,
    other_user_id,
):
    add_attempt(db, user_id, words["Hund"], False)

    other_list = {
        word["german"]: word for word in progress.get_word_list(other_user_id)
    }

    assert other_list["Hund"]["status"] == "new"
    assert other_list["Hund"]["attempts"] == 0