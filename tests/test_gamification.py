from tests.helpers import add_attempt, timestamp_ago


def test_summary_of_a_new_user(gamification, user_id):
    summary = gamification.get_summary(user_id)

    assert summary["points"] == 0
    assert summary["level"] == 1
    assert summary["level_start"] == 0
    assert summary["next_level_at"] == 100
    assert summary["points_into_level"] == 0
    assert summary["points_to_next"] == 100
    assert set(summary["breakdown"]) == {
        "first_answers",
        "reviews",
        "extra_practice",
        "mastery",
        "rounds",
    }
    assert len(summary["rules"]) == 5


def test_summary_counts_the_answers_and_rounds_of_the_user(
    progress,
    gamification,
    words,
    user_id,
):
    progress.record_attempt(user_id, words["Hund"], "der")
    progress.record_attempt(user_id, words["Katze"], "der")
    progress.record_round(user_id, "regular", 10, 10, 30000)

    summary = gamification.get_summary(user_id)

    assert summary["points"] == 10 + 3 + 10
    assert summary["breakdown"]["first_answers"] == 13
    assert summary["breakdown"]["rounds"] == 10


def test_summary_uses_old_history_too(db, gamification, words, user_id):
    add_attempt(db, user_id, words["Hund"], True, timestamp_ago(days=10))
    add_attempt(db, user_id, words["Hund"], True, timestamp_ago(days=9))
    add_attempt(db, user_id, words["Hund"], True, timestamp_ago(days=6))

    summary = gamification.get_summary(user_id)

    assert summary["breakdown"]["first_answers"] == 10
    assert summary["breakdown"]["reviews"] == 5 + 6
    assert summary["breakdown"]["mastery"] == 25
    assert summary["points"] == 10 + 5 + 6 + 25


def test_answer_award_is_for_the_latest_answer(progress, gamification, words, user_id):
    progress.record_attempt(user_id, words["Hund"], "der")
    progress.record_attempt(user_id, words["Katze"], "der")

    award = gamification.get_answer_award(user_id)

    assert award["points_earned"] == 3
    assert award["parts"] == {"first_answers": 3}
    assert award["points_total"] == 13
    assert award["level"] == 1
    assert award["leveled_up"] is False


def test_answer_award_without_any_answer(gamification, user_id):
    award = gamification.get_answer_award(user_id)

    assert award["points_earned"] == 0
    assert award["parts"] == {}
    assert award["points_total"] == 0


def test_round_award_is_for_the_latest_round(progress, gamification, user_id):
    progress.record_round(user_id, "regular", 10, 6, 30000)
    progress.record_round(user_id, "regular", 10, 10, 30000)

    award = gamification.get_round_award(user_id)

    assert award["points_earned"] == 10
    assert award["parts"] == {"rounds": 10}
    assert award["points_total"] == 15


def test_a_short_round_earns_no_bonus(progress, gamification, user_id):
    progress.record_round(user_id, "regular", 4, 4, 30000)

    award = gamification.get_round_award(user_id)

    assert award["points_earned"] == 0
    assert award["parts"] == {}


def test_an_award_tells_when_it_reaches_a_new_level(progress, gamification, user_id):
    for _ in range(9):
        progress.record_round(user_id, "regular", 10, 10, 30000)

    assert gamification.get_round_award(user_id)["leveled_up"] is False

    progress.record_round(user_id, "regular", 10, 10, 30000)

    award = gamification.get_round_award(user_id)

    assert award["points_total"] == 100
    assert award["level"] == 2
    assert award["leveled_up"] is True

    progress.record_round(user_id, "regular", 10, 10, 30000)

    assert gamification.get_round_award(user_id)["leveled_up"] is False


def test_an_award_with_no_points_is_never_a_level_up(progress, gamification, user_id):
    for _ in range(10):
        progress.record_round(user_id, "regular", 10, 10, 30000)

    progress.record_round(user_id, "regular", 3, 3, 30000)

    award = gamification.get_round_award(user_id)

    assert award["points_earned"] == 0
    assert award["leveled_up"] is False


def test_points_are_separate_for_each_user(
    progress,
    gamification,
    words,
    user_id,
    other_user_id,
):
    progress.record_attempt(user_id, words["Hund"], "der")
    progress.record_round(user_id, "regular", 10, 10, 30000)

    assert gamification.get_summary(other_user_id)["points"] == 0
    assert gamification.get_answer_award(other_user_id)["points_earned"] == 0
    assert gamification.get_round_award(other_user_id)["points_earned"] == 0