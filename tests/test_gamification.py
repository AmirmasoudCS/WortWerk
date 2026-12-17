import pytest

from src.gamification.repository import CosmeticLockedError, UnknownCosmeticError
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
        "quests",
    }
    assert len(summary["rules"]) == 6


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


def test_achievements_of_a_new_user_are_all_locked(gamification, user_id):
    data = gamification.get_achievements(user_id)

    assert data["unlocked"] == 0
    assert data["total"] == len(data["achievements"])
    assert data["total"] >= 20
    assert [group["id"] for group in data["groups"]][0] == "answers"
    assert all(item["unlocked"] is False for item in data["achievements"])
    assert all(item["unlocked_at"] is None for item in data["achievements"])


def test_achievements_show_the_progress_towards_each_one(
    progress,
    gamification,
    words,
    user_id,
):
    for _ in range(3):
        progress.record_attempt(user_id, words["Hund"], "der")

    items = {item["id"]: item for item in gamification.get_achievements(user_id)["achievements"]}

    assert items["answers_100"]["value"] == 3
    assert items["answers_100"]["target"] == 100
    assert items["accuracy_90"]["unit"] == "%"
    assert items["first_answer"]["unlocked"] is True


def test_the_first_answer_unlocks_the_first_achievement(progress, gamification, words, user_id):
    progress.record_attempt(user_id, words["Hund"], "der")

    award = gamification.award_answer(user_id)

    assert [item["id"] for item in award["achievements"]] == ["first_answer"]
    assert award["achievements"][0]["name"] == "First steps"
    assert award["points_earned"] == 10


def test_an_unlock_is_announced_only_once(progress, gamification, words, user_id):
    progress.record_attempt(user_id, words["Hund"], "der")
    gamification.award_answer(user_id)

    progress.record_attempt(user_id, words["Katze"], "die")

    assert gamification.award_answer(user_id)["achievements"] == []


def test_unlocks_are_saved_with_the_time(progress, gamification, words, user_id):
    progress.record_attempt(user_id, words["Hund"], "der")
    gamification.award_answer(user_id)

    items = {item["id"]: item for item in gamification.get_achievements(user_id)["achievements"]}

    assert items["first_answer"]["unlocked"] is True
    assert items["first_answer"]["unlocked_at"].endswith("Z")
    assert "T" in items["first_answer"]["unlocked_at"]


def test_a_finished_round_can_unlock_achievements(progress, gamification, user_id):
    progress.record_round(user_id, "regular", 5, 5, 20000)

    award = gamification.award_round(user_id)

    assert [item["id"] for item in award["achievements"]] == ["rounds_1", "perfect_1"]


def test_a_short_round_unlocks_nothing(progress, gamification, user_id):
    progress.record_round(user_id, "regular", 4, 4, 20000)

    assert gamification.award_round(user_id)["achievements"] == []


def test_older_history_is_saved_quietly(db, progress, gamification, words, user_id):
    names = list(words)

    for number in range(99):
        add_attempt(
            db,
            user_id,
            words[names[number % len(names)]],
            number % 2 == 0,
            timestamp_ago(hours=300 - number),
        )

    progress.record_attempt(user_id, words["Hund"], "der")

    award = gamification.award_answer(user_id)
    saved = {item["id"] for item in gamification.get_achievements(user_id)["achievements"] if item["unlocked"]}

    assert [item["id"] for item in award["achievements"]] == ["answers_100"]
    assert {"first_answer", "answers_100"} <= saved


def test_a_summary_check_saves_older_unlocks_without_announcing_them(
    progress,
    gamification,
    words,
    user_id,
):
    progress.record_attempt(user_id, words["Hund"], "der")

    assert gamification.get_achievements(user_id)["unlocked"] == 1

    progress.record_attempt(user_id, words["Katze"], "die")

    assert gamification.award_answer(user_id)["achievements"] == []


def test_checking_achievements_twice_changes_nothing(progress, gamification, words, user_id):
    progress.record_attempt(user_id, words["Hund"], "der")

    first = gamification.get_achievements(user_id)
    second = gamification.get_achievements(user_id)

    assert first == second


def test_an_unlock_is_never_taken_away(db, progress, gamification, words, user_id):
    db.execute(
        "INSERT INTO user_achievements (user_id, achievement_id) VALUES (?, ?)",
        (user_id, "answers_2000"),
    )

    items = {item["id"]: item for item in gamification.get_achievements(user_id)["achievements"]}

    assert items["answers_2000"]["unlocked"] is True
    assert items["answers_2000"]["value"] == 0


def test_achievements_are_separate_for_each_user(
    progress,
    gamification,
    words,
    user_id,
    other_user_id,
):
    progress.record_attempt(user_id, words["Hund"], "der")
    gamification.award_answer(user_id)

    assert gamification.get_achievements(user_id)["unlocked"] == 1
    assert gamification.get_achievements(other_user_id)["unlocked"] == 0
    assert gamification.award_answer(other_user_id)["achievements"] == []


def test_deleting_a_user_deletes_their_achievements(
    db,
    users,
    progress,
    gamification,
    words,
):
    user = users.create_user("kim_x", "geheim123")

    progress.record_attempt(user, words["Hund"], "der")
    gamification.award_answer(user)
    users.delete_user(user, "geheim123")

    assert db.fetch_all("SELECT * FROM user_achievements") == []


def test_cosmetics_of_a_new_user(gamification, user_id):
    data = gamification.get_cosmetics(user_id)

    assert data["equipped"] == {"title": None, "emblem": None, "banner": None}
    assert data["active"]["title"]["id"] == "neuling"
    assert data["active"]["emblem"] is None
    assert data["active"]["banner"]["id"] == "dawn"

    unlocked = {item["id"] for item in data["items"] if item["unlocked"]}

    assert unlocked == {"neuling", "dawn"}


def test_an_achievement_unlocks_its_emblem(progress, gamification, words, user_id):
    progress.record_attempt(user_id, words["Hund"], "der")

    unlocked = {
        item["id"] for item in gamification.get_cosmetics(user_id)["items"] if item["unlocked"]
    }

    assert "emblem_feather" in unlocked


def test_a_cosmetic_can_be_chosen(progress, gamification, words, user_id):
    progress.record_attempt(user_id, words["Hund"], "der")

    data = gamification.set_cosmetics(user_id, {"emblem": "emblem_feather"})

    assert data["equipped"]["emblem"] == "emblem_feather"
    assert data["active"]["emblem"]["icon"] == "feather"
    assert gamification.get_cosmetics(user_id)["equipped"]["emblem"] == "emblem_feather"


def test_choosing_one_thing_keeps_the_others(progress, gamification, words, user_id):
    progress.record_attempt(user_id, words["Hund"], "der")

    gamification.set_cosmetics(user_id, {"emblem": "emblem_feather"})
    data = gamification.set_cosmetics(user_id, {"title": "neuling"})

    assert data["equipped"] == {"title": "neuling", "emblem": "emblem_feather", "banner": None}


def test_a_choice_can_be_cleared(progress, gamification, words, user_id):
    progress.record_attempt(user_id, words["Hund"], "der")
    gamification.set_cosmetics(user_id, {"emblem": "emblem_feather"})

    data = gamification.set_cosmetics(user_id, {"emblem": None})

    assert data["equipped"]["emblem"] is None
    assert data["active"]["emblem"] is None


def test_a_locked_cosmetic_cannot_be_chosen(gamification, user_id):
    with pytest.raises(CosmeticLockedError):
        gamification.set_cosmetics(user_id, {"emblem": "emblem_crown"})

    assert gamification.get_cosmetics(user_id)["equipped"]["emblem"] is None


def test_an_unknown_or_wrong_kind_of_cosmetic_cannot_be_chosen(gamification, user_id):
    with pytest.raises(UnknownCosmeticError):
        gamification.set_cosmetics(user_id, {"emblem": "nope"})

    with pytest.raises(UnknownCosmeticError):
        gamification.set_cosmetics(user_id, {"title": "dawn"})

    with pytest.raises(UnknownCosmeticError):
        gamification.set_cosmetics(user_id, {"accent": "indigo"})


def test_nothing_is_saved_when_one_choice_is_not_allowed(
    progress,
    gamification,
    words,
    user_id,
):
    progress.record_attempt(user_id, words["Hund"], "der")

    with pytest.raises(CosmeticLockedError):
        gamification.set_cosmetics(
            user_id,
            {"emblem": "emblem_feather", "title": "sprachmeister"},
        )

    assert gamification.get_cosmetics(user_id)["equipped"] == {
        "title": None,
        "emblem": None,
        "banner": None,
    }


def test_choices_are_separate_for_each_user(
    progress,
    gamification,
    words,
    user_id,
    other_user_id,
):
    progress.record_attempt(user_id, words["Hund"], "der")
    gamification.set_cosmetics(user_id, {"emblem": "emblem_feather"})

    assert gamification.get_cosmetics(other_user_id)["equipped"]["emblem"] is None

    with pytest.raises(CosmeticLockedError):
        gamification.set_cosmetics(other_user_id, {"emblem": "emblem_feather"})


def test_a_new_emblem_is_announced_with_the_achievement(
    progress,
    gamification,
    words,
    user_id,
):
    progress.record_attempt(user_id, words["Hund"], "der")

    award = gamification.award_answer(user_id)

    assert [item["id"] for item in award["cosmetics"]] == ["emblem_feather"]
    assert award["cosmetics"][0]["type"] == "emblem"
    assert award["cosmetics"][0]["name"] == "Feather"


def test_nothing_is_announced_for_what_was_free_from_the_start(
    progress,
    gamification,
    words,
    user_id,
):
    progress.record_attempt(user_id, words["Hund"], "der")

    announced = {item["id"] for item in gamification.award_answer(user_id)["cosmetics"]}

    assert "neuling" not in announced
    assert "dawn" not in announced


def test_reaching_a_level_announces_its_title(progress, gamification, user_id):
    for _ in range(29):
        progress.record_round(user_id, "regular", 10, 10, 1000)

    progress.record_round(user_id, "regular", 10, 10, 1000)

    award = gamification.award_round(user_id)

    assert award["level"] == 3
    assert [item["id"] for item in award["cosmetics"]] == ["lehrling"]


def test_older_cosmetics_are_not_announced_again(progress, gamification, user_id):
    for _ in range(30):
        progress.record_round(user_id, "regular", 10, 10, 1000)

    gamification.get_cosmetics(user_id)
    progress.record_round(user_id, "regular", 10, 10, 1000)

    assert gamification.award_round(user_id)["cosmetics"] == []


def test_deleting_a_user_deletes_their_choices(db, users, progress, gamification, words):
    user = users.create_user("kim_x", "geheim123")

    progress.record_attempt(user, words["Hund"], "der")
    gamification.set_cosmetics(user, {"emblem": "emblem_feather"})
    users.delete_user(user, "geheim123")

    assert db.fetch_all("SELECT * FROM user_cosmetics") == []