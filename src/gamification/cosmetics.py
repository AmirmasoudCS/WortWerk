from src.gamification.achievements import ACHIEVEMENTS

COSMETIC_TYPES = ("title", "emblem", "banner", "accent")

# What is shown when nothing is chosen (or the choice is no longer valid).
DEFAULT_BANNER = "dawn"


def _cosmetic(
    cosmetic_id: str,
    kind: str,
    name: str,
    unlock: tuple[str, int | str],
    detail: str | None = None,
    icon: str | None = None,
) -> dict:
    """Describe one cosmetic.

    The unlock is ("level", n) or ("achievement", achievement id). Titles
    have the English meaning in detail, emblems the name of their icon.
    """

    return {
        "id": cosmetic_id,
        "type": kind,
        "name": name,
        "detail": detail,
        "icon": icon,
        "unlock": unlock,
    }


COSMETICS = [
    # Titles that come with the level.
    _cosmetic("neuling", "title", "Neuling", ("level", 1), "Beginner"),
    _cosmetic("lehrling", "title", "Lehrling", ("level", 3), "Apprentice"),
    _cosmetic("wortsammler", "title", "Wortsammler", ("level", 5), "Word collector"),
    _cosmetic("artikel_kenner", "title", "Artikel-Kenner", ("level", 8), "Article connoisseur"),
    _cosmetic("sprachfreund", "title", "Sprachfreund", ("level", 10), "Friend of languages"),
    _cosmetic("wortschmied", "title", "Wortschmied", ("level", 15), "Wordsmith"),
    _cosmetic("artikel_profi", "title", "Artikel-Profi", ("level", 20), "Article pro"),
    _cosmetic("sprachmeister", "title", "Sprachmeister", ("level", 30), "Language master"),
    # Titles that come with an achievement.
    _cosmetic("treffsicher", "title", "Treffsicher", ("achievement", "accuracy_90"), "Sure shot"),
    _cosmetic("perfektionist", "title", "Perfektionist", ("achievement", "accuracy_100"), "Perfectionist"),
    _cosmetic("durchhalter", "title", "Durchhalter", ("achievement", "comeback_50"), "Someone who never gives up"),
    _cosmetic("marathonlaeufer", "title", "Marathonläufer", ("achievement", "answers_2000"), "Marathon runner"),
    _cosmetic("a1_profi", "title", "A1-Profi", ("achievement", "vocab_a1"), "A1 pro"),
    _cosmetic("der_experte", "title", "Der-Experte", ("achievement", "master_der"), "The der expert"),
    _cosmetic("die_expertin", "title", "Die-Expertin", ("achievement", "master_die"), "The die expert"),
    _cosmetic("das_experte", "title", "Das-Experte", ("achievement", "master_das"), "The das expert"),
    # Emblems (the icon names are drawn by the frontend).
    _cosmetic("emblem_feather", "emblem", "Feather", ("achievement", "first_answer"), icon="feather"),
    _cosmetic("emblem_sparkles", "emblem", "Sparkles", ("achievement", "perfect_1"), icon="sparkles"),
    _cosmetic("emblem_leaf", "emblem", "Leaf", ("achievement", "rounds_10"), icon="leaf"),
    _cosmetic("emblem_brain", "emblem", "Brain", ("achievement", "mastered_10"), icon="brain"),
    _cosmetic("emblem_target", "emblem", "Bullseye", ("achievement", "accuracy_90"), icon="target"),
    _cosmetic("emblem_rocket", "emblem", "Rocket", ("achievement", "answers_500"), icon="rocket"),
    _cosmetic("emblem_shield", "emblem", "Shield", ("achievement", "comeback_10"), icon="shield"),
    _cosmetic("emblem_star", "emblem", "Star", ("achievement", "level_5"), icon="star"),
    _cosmetic("emblem_flame", "emblem", "Flame", ("achievement", "perfect_10"), icon="flame"),
    _cosmetic("emblem_book", "emblem", "Open book", ("achievement", "mastered_50"), icon="book-open"),
    _cosmetic("emblem_gem", "emblem", "Gem", ("achievement", "answers_2000"), icon="gem"),
    _cosmetic("emblem_trophy", "emblem", "Trophy", ("achievement", "level_20"), icon="trophy"),
    _cosmetic("emblem_crown", "emblem", "Crown", ("achievement", "mastered_200"), icon="crown"),
    # Banners (the colours are drawn by the frontend).
    _cosmetic("dawn", "banner", "Dawn", ("level", 1)),
    _cosmetic("meadow", "banner", "Meadow", ("level", 4)),
    _cosmetic("ocean", "banner", "Ocean", ("level", 7)),
    _cosmetic("sunset", "banner", "Sunset", ("level", 12)),
    _cosmetic("aurora", "banner", "Aurora", ("level", 18)),
    _cosmetic("midnight", "banner", "Midnight", ("level", 25)),
    # Extra accent colours. The first seven colours are free and not listed here.
    _cosmetic("indigo", "accent", "Indigo", ("level", 6)),
    _cosmetic("sky", "accent", "Sky", ("achievement", "answers_100")),
    _cosmetic("fuchsia", "accent", "Fuchsia", ("achievement", "perfect_10")),
    _cosmetic("lime", "accent", "Lime", ("achievement", "mastered_50")),
    _cosmetic("slate", "accent", "Slate", ("level", 12)),
]

COSMETICS_BY_ID = {cosmetic["id"]: cosmetic for cosmetic in COSMETICS}

_ACHIEVEMENT_NAMES = {achievement["id"]: achievement["name"] for achievement in ACHIEVEMENTS}


def unlock_hint(cosmetic: dict) -> str:
    """Say how a cosmetic is unlocked, e.g. "Reach level 5"."""

    kind, value = cosmetic["unlock"]

    if kind == "level":
        return f"Reach level {value}"

    return f"Unlock the achievement \u201c{_ACHIEVEMENT_NAMES[value]}\u201d"


def unlocked_cosmetics(level: int, achievement_ids: set[str]) -> set[str]:
    """Return the ids of the cosmetics a level and achievements unlock.

    Nothing is stored: levels and unlocked achievements only ever go up,
    so a cosmetic that is unlocked stays unlocked.
    """

    unlocked = set()

    for cosmetic in COSMETICS:
        kind, value = cosmetic["unlock"]

        if kind == "level" and level >= value:
            unlocked.add(cosmetic["id"])
        elif kind == "achievement" and value in achievement_ids:
            unlocked.add(cosmetic["id"])

    return unlocked


def brief(cosmetic: dict) -> dict:
    """Return what the app needs to show a cosmetic."""

    return {
        "id": cosmetic["id"],
        "type": cosmetic["type"],
        "name": cosmetic["name"],
        "detail": cosmetic["detail"],
        "icon": cosmetic["icon"],
    }


def describe_items(unlocked: set[str]) -> list[dict]:
    """Return the whole collection with what is unlocked and how to get the rest."""

    return [
        {
            **brief(cosmetic),
            "unlocked": cosmetic["id"] in unlocked,
            "hint": unlock_hint(cosmetic),
        }
        for cosmetic in COSMETICS
    ]


def default_title(unlocked: set[str]) -> dict | None:
    """Return the highest title that comes with a level (the automatic title)."""

    candidates = [
        cosmetic
        for cosmetic in COSMETICS
        if cosmetic["type"] == "title"
        and cosmetic["unlock"][0] == "level"
        and cosmetic["id"] in unlocked
    ]

    if not candidates:
        return None

    return max(candidates, key=lambda cosmetic: cosmetic["unlock"][1])


def resolve_active(equipped: dict, unlocked: set[str]) -> dict:
    """Return what is shown on the profile.

    A choice counts only while it exists, has the right type and is
    unlocked. Otherwise the title is the highest level title, the emblem
    is empty and the banner is the free default.
    """

    def chosen(kind: str, cosmetic_id: str | None) -> dict | None:
        cosmetic = COSMETICS_BY_ID.get(cosmetic_id or "")

        if cosmetic and cosmetic["type"] == kind and cosmetic["id"] in unlocked:
            return cosmetic

        return None

    title = chosen("title", equipped.get("title")) or default_title(unlocked)
    emblem = chosen("emblem", equipped.get("emblem"))
    banner = chosen("banner", equipped.get("banner")) or COSMETICS_BY_ID[DEFAULT_BANNER]

    return {
        "title": brief(title) if title else None,
        "emblem": brief(emblem) if emblem else None,
        "banner": brief(banner),
    }