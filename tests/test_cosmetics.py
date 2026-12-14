import pytest

from src.gamification.achievements import ACHIEVEMENTS
from src.gamification.cosmetics import (
    COSMETIC_TYPES,
    COSMETICS,
    COSMETICS_BY_ID,
    DEFAULT_BANNER,
    brief,
    default_title,
    describe_items,
    resolve_active,
    unlock_hint,
    unlocked_cosmetics,
)

NOTHING_CHOSEN = {"title": None, "emblem": None, "banner": None}


def test_cosmetic_ids_are_unique():
    ids = [cosmetic["id"] for cosmetic in COSMETICS]

    assert len(ids) == len(set(ids))


def test_every_kind_of_cosmetic_exists():
    assert {cosmetic["type"] for cosmetic in COSMETICS} == set(COSMETIC_TYPES)


def test_the_catalog_is_a_few_dozen_items():
    assert 30 <= len(COSMETICS) <= 60


def test_achievement_unlocks_point_at_real_achievements():
    achievement_ids = {achievement["id"] for achievement in ACHIEVEMENTS}

    for cosmetic in COSMETICS:
        kind, value = cosmetic["unlock"]

        if kind == "achievement":
            assert value in achievement_ids, cosmetic["id"]


def test_level_unlocks_are_positive_whole_numbers():
    for cosmetic in COSMETICS:
        kind, value = cosmetic["unlock"]

        assert kind in ("level", "achievement")

        if kind == "level":
            assert isinstance(value, int) and value >= 1


def test_titles_have_an_english_meaning_and_emblems_an_icon():
    for cosmetic in COSMETICS:
        if cosmetic["type"] == "title":
            assert cosmetic["detail"]

        if cosmetic["type"] == "emblem":
            assert cosmetic["icon"]
        else:
            assert cosmetic["icon"] is None


def test_the_level_titles_are_in_order_and_start_at_level_one():
    levels = [
        cosmetic["unlock"][1]
        for cosmetic in COSMETICS
        if cosmetic["type"] == "title" and cosmetic["unlock"][0] == "level"
    ]

    assert levels == sorted(levels)
    assert levels[0] == 1


def test_the_default_banner_is_free():
    assert COSMETICS_BY_ID[DEFAULT_BANNER]["type"] == "banner"
    assert COSMETICS_BY_ID[DEFAULT_BANNER]["unlock"] == ("level", 1)


def test_the_first_level_unlocks_only_the_free_things():
    assert unlocked_cosmetics(1, set()) == {"neuling", "dawn"}


def test_a_higher_level_unlocks_more():
    unlocked = unlocked_cosmetics(5, set())

    assert {"neuling", "lehrling", "wortsammler", "dawn", "meadow", "indigo"} - {"indigo"} <= unlocked
    assert "artikel_kenner" not in unlocked
    assert "indigo" not in unlocked
    assert "indigo" in unlocked_cosmetics(6, set())


def test_achievements_unlock_their_cosmetics():
    unlocked = unlocked_cosmetics(1, {"first_answer", "accuracy_90"})

    assert {"emblem_feather", "emblem_target", "treffsicher"} <= unlocked
    assert "emblem_rocket" not in unlocked


def test_more_level_or_achievements_never_unlock_less():
    achievements = [achievement["id"] for achievement in ACHIEVEMENTS]

    for level in range(1, 40):
        for count in range(0, len(achievements) + 1, 3):
            now = unlocked_cosmetics(level, set(achievements[:count]))

            assert now <= unlocked_cosmetics(level + 1, set(achievements[:count]))
            assert now <= unlocked_cosmetics(level, set(achievements[: count + 3]))


def test_every_cosmetic_can_be_unlocked_at_some_point():
    everything = unlocked_cosmetics(100, {achievement["id"] for achievement in ACHIEVEMENTS})

    assert everything == {cosmetic["id"] for cosmetic in COSMETICS}


def test_unlock_hints():
    assert unlock_hint(COSMETICS_BY_ID["wortsammler"]) == "Reach level 5"
    assert (
        unlock_hint(COSMETICS_BY_ID["durchhalter"])
        == "Unlock the achievement \u201cNever give up\u201d"
    )


def test_describe_items_marks_what_is_unlocked():
    items = {item["id"]: item for item in describe_items({"neuling", "dawn"})}

    assert len(items) == len(COSMETICS)
    assert items["neuling"]["unlocked"] is True
    assert items["lehrling"]["unlocked"] is False
    assert items["lehrling"]["hint"] == "Reach level 3"
    assert items["lehrling"]["detail"] == "Apprentice"
    assert items["emblem_crown"]["icon"] == "crown"


def test_brief_has_what_the_app_needs():
    assert brief(COSMETICS_BY_ID["emblem_feather"]) == {
        "id": "emblem_feather",
        "type": "emblem",
        "name": "Feather",
        "detail": None,
        "icon": "feather",
    }


def test_the_default_title_is_the_highest_level_title():
    assert default_title({"neuling", "lehrling", "wortsammler"})["id"] == "wortsammler"
    assert default_title(unlocked_cosmetics(30, set()))["id"] == "sprachmeister"


def test_achievement_titles_are_never_the_default():
    unlocked = {"durchhalter", "treffsicher"}

    assert default_title(unlocked) is None


def test_nothing_chosen_shows_the_defaults():
    active = resolve_active(NOTHING_CHOSEN, unlocked_cosmetics(3, set()))

    assert active["title"]["id"] == "lehrling"
    assert active["emblem"] is None
    assert active["banner"]["id"] == "dawn"


def test_a_valid_choice_is_shown():
    unlocked = unlocked_cosmetics(5, {"first_answer", "comeback_50"})
    equipped = {"title": "durchhalter", "emblem": "emblem_feather", "banner": "meadow"}

    active = resolve_active(equipped, unlocked)

    assert active["title"]["id"] == "durchhalter"
    assert active["emblem"]["id"] == "emblem_feather"
    assert active["banner"]["id"] == "meadow"


@pytest.mark.parametrize(
    "equipped",
    [
        {"title": "sprachmeister", "emblem": "emblem_crown", "banner": "midnight"},
        {"title": "emblem_feather", "emblem": "wortsammler", "banner": "neuling"},
        {"title": "nope", "emblem": "nope", "banner": "nope"},
    ],
)
def test_a_choice_that_is_locked_wrong_or_unknown_is_ignored(equipped):
    active = resolve_active(equipped, unlocked_cosmetics(3, {"first_answer"}))

    assert active["title"]["id"] == "lehrling"
    assert active["emblem"] is None
    assert active["banner"]["id"] == "dawn"