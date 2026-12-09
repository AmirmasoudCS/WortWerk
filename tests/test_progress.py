import pytest

from src.progress.repository import (
    MAX_COUNTED_RESPONSE_MS,
    WordNotFoundError,
)
from src.vocabulary.repository import InvalidArticleError
from tests.helpers import add_attempt, timestamp_ago


def test_record_correct_attempt(progress, words, user_id):
    """A correct answer is stored and reported as correct."""

    result = progress.record_attempt(user_id, words["Hund"], "der", 1200)

    assert result == {
        "is_correct": True,
        "correct_article": "der",
        "german": "Hund",
    }


def test_record_wrong_attempt_reveals_correct_article(progress, words, user_id):
    """A wrong answer returns the right article."""

    result = progress.record_attempt(user_id, words["Katze"], "das")

    assert result["is_correct"] is False
    assert result["correct_article"] == "die"


def test_article_is_normalised(progress, words, user_id):
    """Case and spaces in the chosen article do not matter."""

    result = progress.record_attempt(user_id, words["Hund"], "  DER ")

    assert result["is_correct"] is True


def test_invalid_article_is_rejected(progress, words, user_id):
    """Only der, die and das are accepted."""

    with pytest.raises(InvalidArticleError):
        progress.record_attempt(user_id, words["Hund"], "den")


def test_unknown_word_is_rejected(progress, words, user_id):
    """Answers for words that do not exist are refused."""

    with pytest.raises(WordNotFoundError):
        progress.record_attempt(user_id, 9999, "der")


def test_three_correct_answers_in_a_row_master_a_word(progress, words, user_id):
    """Mastery means the last three answers were all correct."""

    for _ in range(3):
        progress.record_attempt(user_id, words["Hund"], "der")

    stats = progress.get_word_stats(user_id)

    assert stats[words["Hund"]]["mastered"] is True
    assert stats[words["Hund"]]["attempts"] == 3


def test_a_mistake_removes_mastery(progress, words, user_id):
    """One wrong answer means the word is no longer mastered."""

    for _ in range(3):
        progress.record_attempt(user_id, words["Hund"], "der")

    progress.record_attempt(user_id, words["Hund"], "die")

    stats = progress.get_word_stats(user_id)

    assert stats[words["Hund"]]["mastered"] is False
    assert len(stats[words["Hund"]]["recent"]) == 3


def test_two_correct_answers_are_not_mastery(progress, words, user_id):
    """Mastery needs three answers."""

    for _ in range(2):
        progress.record_attempt(user_id, words["Hund"], "der")

    assert progress.get_word_stats(user_id)[words["Hund"]]["mastered"] is False


def test_summary_for_new_user_is_empty(progress, words, user_id):
    """Nothing practised yet."""

    summary = progress.get_summary(user_id)

    assert summary["attempts"] == 0
    assert summary["accuracy"] == 0.0
    assert summary["avg_response_ms"] is None
    assert summary["words_seen"] == 0
    assert summary["words_total"] == len(words)


def test_summary_counts_accuracy_and_speed(progress, words, user_id):
    """Totals, per-article numbers and average times add up."""

    progress.record_attempt(user_id, words["Hund"], "der", 2000)
    progress.record_attempt(user_id, words["Katze"], "das", 4000)
    progress.record_attempt(user_id, words["Haus"], "das", None)

    summary = progress.get_summary(user_id)

    assert summary["attempts"] == 3
    assert summary["correct"] == 2
    assert summary["accuracy"] == pytest.approx(66.67, abs=0.01)
    assert summary["avg_response_ms"] == 3000
    assert summary["words_seen"] == 3

    assert summary["by_article"]["der"] == {"attempts": 1, "correct": 1, "avg_ms": 2000}
    assert summary["by_article"]["die"] == {"attempts": 1, "correct": 0, "avg_ms": 4000}
    assert summary["by_article"]["das"] == {"attempts": 1, "correct": 1, "avg_ms": None}
    assert summary["by_level"]["A1"] == {"attempts": 3, "correct": 2}
    assert summary["by_level"]["B1"] == {"attempts": 0, "correct": 0}


def test_slow_answers_do_not_count_towards_speed(progress, words, user_id):
    """Answers left hanging for a long time are ignored for speed only."""

    progress.record_attempt(user_id, words["Hund"], "der", 2000)
    progress.record_attempt(user_id, words["Katze"], "die", MAX_COUNTED_RESPONSE_MS + 1)

    summary = progress.get_summary(user_id)

    assert summary["attempts"] == 2
    assert summary["avg_response_ms"] == 2000


def test_recent_activity_groups_by_day(progress, words, user_id, db):
    """Today's answers are counted, old ones fall outside the window."""

    progress.record_attempt(user_id, words["Hund"], "der", 1000)
    progress.record_attempt(user_id, words["Katze"], "das", 3000)
    add_attempt(db, user_id, words["Haus"], True, timestamp_ago(days=30))

    activity = progress.get_recent_activity(user_id, days=14)

    assert len(activity) == 1
    assert activity[0]["attempts"] == 2
    assert activity[0]["correct"] == 1
    assert activity[0]["avg_ms"] == 2000


def test_weak_words_are_worst_first(progress, words, user_id):
    """Words with the lowest accuracy come first."""

    for _ in range(2):
        progress.record_attempt(user_id, words["Katze"], "das")

    progress.record_attempt(user_id, words["Tisch"], "die")
    progress.record_attempt(user_id, words["Tisch"], "der")

    weak = progress.get_weak_words(user_id)

    assert [word["german"] for word in weak] == ["Katze", "Tisch"]
    assert weak[0]["article"] == "die"
    assert weak[0]["level"] == "A1"
    assert (weak[0]["attempts"], weak[0]["correct"]) == (2, 0)


def test_weak_words_respect_the_limit(progress, words, user_id):
    """Only the requested number of words is returned."""

    for german in ("Katze", "Tisch", "Haus"):
        progress.record_attempt(user_id, words[german], "die" if german != "Katze" else "das")

    assert len(progress.get_weak_words(user_id, limit=2)) == 2


def test_recovered_and_mastered_words_are_not_weak(progress, words, user_id):
    """Words answered correctly three times in a row leave the list."""

    progress.record_attempt(user_id, words["Hund"], "die")

    for _ in range(3):
        progress.record_attempt(user_id, words["Hund"], "der")

    assert progress.get_weak_words(user_id) == []


def test_words_never_missed_are_not_weak(progress, words, user_id):
    """Only words with at least one mistake can be weak."""

    progress.record_attempt(user_id, words["Hund"], "der")

    assert progress.get_weak_words(user_id) == []


def test_progress_is_separate_per_user(progress, words, user_id, other_user_id):
    """One user's answers never show up for another."""

    progress.record_attempt(user_id, words["Hund"], "die")

    assert progress.get_summary(other_user_id)["attempts"] == 0
    assert progress.get_weak_words(other_user_id) == []
    assert progress.get_word_stats(other_user_id) == {}
    assert progress.get_schedule(other_user_id) == {}