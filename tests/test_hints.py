import pytest

from src.hints.article_rules import (
    CATEGORY_RULES,
    SUFFIX_RULES,
    get_article_hint,
    get_rules_overview,
)


@pytest.mark.parametrize(
    "german, article, snippet",
    [
        ("Freiheit", "die", "-heit are always die"),
        ("Möglichkeit", "die", "-keit are always die"),
        ("Freundschaft", "die", "-schaft are always die"),
        ("Zeitung", "die", "-ung are nearly always die"),
        ("Nation", "die", "-tion are always die"),
        ("Universität", "die", "-tät are always die"),
        ("Mädchen", "das", "-chen are always das"),
        ("Tourismus", "der", "-ismus are always der"),
        ("Liebling", "der", "-ling are always der"),
        ("Ergebnis", "das", "Most words ending in -nis are das"),
        ("Instrument", "das", "Most words ending in -ment are das"),
        ("Journalist", "der", "Most words ending in -ist are der"),
        ("Musik", "die", "Most words ending in -ik are die"),
        ("Lampe", "die", "Most words ending in -e are die"),
    ],
)
def test_matching_rule_gives_a_hint(german, article, snippet):
    """A word that follows its ending rule gets an explaining hint."""

    hint = get_article_hint(german, article)

    assert hint is not None
    assert hint["is_exception"] is False
    assert snippet in hint["text"]


@pytest.mark.parametrize(
    "german, article",
    [
        ("Sprung", "der"),
        ("Erlaubnis", "die"),
        ("Moment", "der"),
        ("Brei", "der"),
        ("Glanz", "der"),
        ("Kunde", "der"),
        ("Ende", "das"),
    ],
)
def test_word_breaking_a_rule_is_marked_as_exception(german, article):
    """Exceptions are named as such instead of teaching the wrong rule."""

    hint = get_article_hint(german, article)

    assert hint is not None
    assert hint["is_exception"] is True
    assert hint["text"].startswith("Careful")
    assert german in hint["text"]
    assert f"({article})" in hint["text"]


@pytest.mark.parametrize(
    "german, article",
    [("Montag", "der"), ("Dezember", "der"), ("Sommer", "der"), ("Norden", "der")],
)
def test_calendar_and_direction_words_are_der(german, article):
    """Days, months, seasons and directions have their own rule."""

    hint = get_article_hint(german, article)

    assert hint is not None
    assert hint["is_exception"] is False
    assert "always der" in hint["text"]


@pytest.mark.parametrize(
    "german, article",
    [("Hund", "der"), ("Haus", "das"), ("Raum", "der"), ("Lehrer", "der")],
)
def test_words_without_a_rule_get_no_hint(german, article):
    """No rule applies, so no hint is shown."""

    assert get_article_hint(german, article) is None


@pytest.mark.parametrize(
    "german, article",
    [("Ei", "das"), ("Tanz", "der"), ("Tor", "das"), ("Uhr", "die")],
)
def test_short_words_do_not_trigger_suffix_rules(german, article):
    """The ending must follow at least two other letters."""

    assert get_article_hint(german, article) is None


def test_longest_ending_wins():
    """'-keit' must not be read as the shorter '-ei' or '-e' rules."""

    hint = get_article_hint("Möglichkeit", "die")

    assert "-keit" in hint["text"]


def test_example_is_left_out_when_it_is_the_word_itself():
    """No 'e.g. die Nation' when the word is Nation."""

    hint = get_article_hint("Nation", "die")

    assert "e.g." not in hint["text"]


def test_matching_ignores_case_and_spaces():
    """Input is normalised before matching."""

    assert get_article_hint("  FREIHEIT ", "die") is not None


def test_exception_to_e_rule_includes_extra_note():
    """The -e rule has many exceptions, and says so."""

    hint = get_article_hint("Kunde", "der")

    assert "many exceptions" in hint["text"]


def word(german: str, article: str) -> dict:
    return {"german": german, "article": article}


def overview_by_title(words) -> dict:
    return {rule["title"]: rule for rule in get_rules_overview(words)}


def test_overview_has_every_rule_even_without_words():
    overview = get_rules_overview([])

    assert len(overview) == len(SUFFIX_RULES) + len(CATEGORY_RULES)
    assert all(rule["follows"] == [] for rule in overview)
    assert all(rule["exceptions"] == [] for rule in overview)


def test_overview_describes_a_rule_like_its_hint():
    rules = overview_by_title([])

    assert rules["-heit"] == {
        "kind": "ending",
        "title": "-heit",
        "article": "die",
        "strength": "always",
        "description": "Words ending in -heit are always die.",
        "example": "die Gesundheit",
        "note": None,
        "follows": [],
        "exceptions": [],
    }
    assert rules["-ung"]["description"] == "Words ending in -ung are nearly always die."
    assert rules["-e"]["description"] == "Most words ending in -e are die."
    assert "many exceptions" in rules["-e"]["note"]
    assert rules["Months"]["kind"] == "category"
    assert rules["Months"]["description"] == "Months are always der."
    assert rules["Months"]["example"] == "der Januar"


def test_overview_lists_the_strongest_rules_first():
    strengths = [rule["strength"] for rule in get_rules_overview([])]
    order = {"always": 0, "nearly always": 1, "mostly": 2}

    assert strengths == sorted(strengths, key=order.get)
    assert strengths[0] == "always"
    assert strengths[-1] == "mostly"


def test_overview_sorts_words_into_follows_and_exceptions():
    rules = overview_by_title(
        [
            word("Freiheit", "die"),
            word("Sprung", "der"),
            word("Zeitung", "die"),
            word("Ende", "das"),
        ]
    )

    assert rules["-heit"]["follows"] == [word("Freiheit", "die")]
    assert rules["-ung"]["follows"] == [word("Zeitung", "die")]
    assert rules["-ung"]["exceptions"] == [word("Sprung", "der")]
    assert rules["-e"]["exceptions"] == [word("Ende", "das")]


def test_overview_lists_a_word_under_its_category_not_its_ending():
    rules = overview_by_title(
        [
            word("Frühling", "der"),
            word("Montag", "der"),
            word("Dezember", "die"),
        ]
    )

    assert rules["Seasons"]["follows"] == [word("Frühling", "der")]
    assert rules["-ling"]["follows"] == []
    assert rules["Days of the week"]["follows"] == [word("Montag", "der")]
    assert rules["Months"]["exceptions"] == [word("Dezember", "die")]


def test_overview_leaves_out_words_without_a_rule():
    rules = get_rules_overview(
        [word("Hund", "der"), word("Haus", "das"), word("Ei", "das")]
    )

    assert all(rule["follows"] == [] for rule in rules)
    assert all(rule["exceptions"] == [] for rule in rules)


def test_overview_keeps_each_word_once():
    rules = get_rules_overview([word("Freiheit", "die"), word("Zeitung", "die")])

    listed = [
        entry["german"]
        for rule in rules
        for entry in rule["follows"] + rule["exceptions"]
    ]

    assert sorted(listed) == ["Freiheit", "Zeitung"]


@pytest.mark.parametrize(
    "german, article",
    [
        ("Freiheit", "die"),
        ("Möglichkeit", "die"),
        ("Zeitung", "die"),
        ("Sprung", "der"),
        ("Mädchen", "das"),
        ("Moment", "der"),
        ("Lampe", "die"),
        ("Ende", "das"),
        ("Frühling", "der"),
        ("Montag", "der"),
        ("Montag", "die"),
        ("Dezember", "das"),
    ],
)
def test_overview_agrees_with_the_hints(german, article):
    """A word is an exception on the rules page exactly when its hint says so."""

    hint = get_article_hint(german, article)
    listed_as_exception = any(
        german == entry["german"]
        for rule in get_rules_overview([word(german, article)])
        for entry in rule["exceptions"]
    )

    assert hint is not None
    assert hint["is_exception"] is listed_as_exception