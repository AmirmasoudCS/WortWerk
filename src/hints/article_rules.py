from typing import NamedTuple


class SuffixRule(NamedTuple):
    """A word-ending rule that hints at the article."""

    suffix: str
    article: str
    strength: str
    example: str
    exception_note: str | None = None


# Strengths: "always", "nearly always", "mostly".
_SUFFIX_RULES = [
    SuffixRule("schaft", "die", "always", "die Freundschaft"),
    SuffixRule("heit", "die", "always", "die Gesundheit"),
    SuffixRule("keit", "die", "always", "die Möglichkeit"),
    SuffixRule("tion", "die", "always", "die Nation"),
    SuffixRule("sion", "die", "always", "die Version"),
    SuffixRule("tät", "die", "always", "die Universität"),
    SuffixRule("ismus", "der", "always", "der Tourismus"),
    SuffixRule("ling", "der", "always", "der Frühling"),
    SuffixRule("chen", "das", "always", "das Mädchen"),
    SuffixRule("lein", "das", "always", "das Fräulein"),
    SuffixRule("ung", "die", "nearly always", "die Zeitung"),
    SuffixRule("ment", "das", "mostly", "das Instrument"),
    SuffixRule("tum", "das", "mostly", "das Eigentum"),
    SuffixRule("nis", "das", "mostly", "das Ergebnis"),
    SuffixRule("enz", "die", "mostly", "die Konferenz"),
    SuffixRule("anz", "die", "mostly", "die Toleranz"),
    SuffixRule("ant", "der", "mostly", "der Praktikant"),
    SuffixRule("ist", "der", "mostly", "der Journalist"),
    SuffixRule("ur", "die", "mostly", "die Kultur"),
    SuffixRule("ik", "die", "mostly", "die Musik"),
    SuffixRule("ie", "die", "mostly", "die Familie"),
    SuffixRule("ei", "die", "mostly", "die Bäckerei"),
    SuffixRule("or", "der", "mostly", "der Motor"),
    SuffixRule(
        "e",
        "die",
        "mostly",
        "die Lampe",
        "There are many exceptions, such as male people and animals "
        "(der Kunde, der Hase) and words like der Name or das Ende.",
    ),
]

# The longest suffix must be checked first (-nis before -is, -ung before -g).
SUFFIX_RULES = sorted(
    _SUFFIX_RULES,
    key=lambda rule: len(rule.suffix),
    reverse=True,
)

CATEGORY_RULES = [
    (
        "Days of the week",
        "der",
        {
            "montag", "dienstag", "mittwoch", "donnerstag",
            "freitag", "samstag", "sonnabend", "sonntag",
        },
    ),
    (
        "Months",
        "der",
        {
            "januar", "februar", "märz", "april", "mai", "juni", "juli",
            "august", "september", "oktober", "november", "dezember",
        },
    ),
    (
        "Seasons",
        "der",
        {"frühling", "sommer", "herbst", "winter"},
    ),
    (
        "Compass directions",
        "der",
        {"norden", "süden", "osten", "westen"},
    ),
]

# One example for each category, shown on the rules page.
CATEGORY_EXAMPLES = {
    "Days of the week": "der Montag",
    "Months": "der Januar",
    "Seasons": "der Sommer",
    "Compass directions": "der Norden",
}

STRENGTH_ORDER = {"always": 0, "nearly always": 1, "mostly": 2}

# A suffix only counts when at least two letters come before it.
MIN_STEM_LENGTH = 2


def _strength_phrase(rule: SuffixRule) -> str:
    """Return the beginning of a rule sentence for its strength."""

    if rule.strength == "mostly":
        return f"Most words ending in -{rule.suffix} are"

    return f"Words ending in -{rule.suffix} are {rule.strength}"


def _find_category(word: str) -> tuple[str, str] | None:
    """Return the name and article of a lower-case word's category, if any."""

    for category, rule_article, words in CATEGORY_RULES:
        if word in words:
            return category, rule_article

    return None


def _find_suffix_rule(word: str) -> SuffixRule | None:
    """Return the ending rule that applies to a lower-case word, if any."""

    for rule in SUFFIX_RULES:
        if not word.endswith(rule.suffix):
            continue

        if len(word) < len(rule.suffix) + MIN_STEM_LENGTH:
            continue

        return rule

    return None


def get_article_hint(german: str, article: str) -> dict | None:
    """Return a hint for a word, or None when no rule applies.

    When a rule applies but the word does not follow it, the hint
    says so, so the learner does not take the rule too literally.
    """

    word = german.strip().lower()
    category = _find_category(word)

    if category is not None:
        category_name, rule_article = category

        if rule_article == article:
            return {
                "text": f"{category_name} are always {rule_article}.",
                "is_exception": False,
            }

        return {
            "text": (
                f"{category_name} are usually {rule_article}, "
                f"but {german} is {article}."
            ),
            "is_exception": True,
        }

    rule = _find_suffix_rule(word)

    if rule is None:
        return None

    if rule.article == article:
        text = f"{_strength_phrase(rule)} {rule.article}"

        if rule.example.split()[-1].lower() != word:
            text += f", e.g. {rule.example}"

        return {"text": text + ".", "is_exception": False}

    text = (
        f"Careful: {_strength_phrase(rule).lower()} {rule.article}, "
        f"but {german} is an exception ({article})."
    )

    if rule.exception_note:
        text += f" {rule.exception_note}"

    return {"text": text, "is_exception": True}


def get_rules_overview(words) -> list[dict]:
    """Return every rule with the vocabulary words that follow or break it.

    Each word is listed under the one rule its hint would use, so the
    rules page and the hints always agree. Words that no rule applies
    to are left out. The strongest rules come first.
    """

    entries: dict[tuple[str, str], dict] = {}

    for rule in _SUFFIX_RULES:
        entries[("ending", rule.suffix)] = {
            "kind": "ending",
            "title": f"-{rule.suffix}",
            "article": rule.article,
            "strength": rule.strength,
            "description": f"{_strength_phrase(rule)} {rule.article}.",
            "example": rule.example,
            "note": rule.exception_note,
            "follows": [],
            "exceptions": [],
        }

    for category, rule_article, _ in CATEGORY_RULES:
        entries[("category", category)] = {
            "kind": "category",
            "title": category,
            "article": rule_article,
            "strength": "always",
            "description": f"{category} are always {rule_article}.",
            "example": CATEGORY_EXAMPLES[category],
            "note": None,
            "follows": [],
            "exceptions": [],
        }

    for row in words:
        german = row["german"]
        word = german.strip().lower()
        category = _find_category(word)

        if category is not None:
            key = ("category", category[0])
            rule_article = category[1]
        else:
            rule = _find_suffix_rule(word)

            if rule is None:
                continue

            key = ("ending", rule.suffix)
            rule_article = rule.article

        group = "follows" if row["article"] == rule_article else "exceptions"

        entries[key][group].append(
            {
                "german": german,
                "article": row["article"],
            }
        )

    return sorted(
        entries.values(),
        key=lambda entry: STRENGTH_ORDER[entry["strength"]],
    )