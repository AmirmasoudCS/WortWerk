import pytest

from src.hints.article_rules import get_article_hint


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