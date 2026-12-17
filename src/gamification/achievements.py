from collections import Counter
from datetime import date

from src.gamification.daily import streaks
from src.gamification.levels import level_for_points
from src.gamification.rules import MIN_ROUND_ANSWERS

ACCURACY_WINDOW = 50

GROUPS = [
    {"id": "answers", "title": "Answers"},
    {"id": "mastery", "title": "Mastery"},
    {"id": "vocabulary", "title": "Vocabulary levels"},
    {"id": "accuracy", "title": "Accuracy"},
    {"id": "rounds", "title": "Rounds"},
    {"id": "articles", "title": "Articles"},
    {"id": "comebacks", "title": "Comebacks"},
    {"id": "levels", "title": "Levels"},
    {"id": "consistency", "title": "Consistency"},
]


def _achievement(
    achievement_id: str,
    group: str,
    tier: str | None,
    name: str,
    description: str,
    metric: str | None = None,
    target: int | float = 1,
    unit: str = "",
    level: str | None = None,
) -> dict:
    """Describe one achievement.

    It is unlocked when the snapshot value of the metric reaches the
    target. A vocabulary level achievement (level is set) is unlocked
    when every word of that level is mastered.
    """

    return {
        "id": achievement_id,
        "group": group,
        "tier": tier,
        "name": name,
        "description": description,
        "metric": metric,
        "target": target,
        "unit": unit,
        "level": level,
    }


ACHIEVEMENTS = [
    _achievement("first_answer", "answers", None, "First steps", "Answer your first word.", "answers", 1),
    _achievement("answers_100", "answers", "bronze", "Warm-up", "Give 100 answers.", "answers", 100),
    _achievement("answers_500", "answers", "silver", "Regular", "Give 500 answers.", "answers", 500),
    _achievement("answers_2000", "answers", "gold", "Marathon", "Give 2,000 answers.", "answers", 2000),
    _achievement("mastered_1", "mastery", None, "Got it!", "Master your first word.", "mastered_words", 1),
    _achievement("mastered_10", "mastery", "bronze", "Word collector", "Master 10 words.", "mastered_words", 10),
    _achievement("mastered_50", "mastery", "silver", "Wortschmied", "Master 50 words.", "mastered_words", 50),
    _achievement("mastered_200", "mastery", "gold", "Wortmeister", "Master 200 words.", "mastered_words", 200),
    _achievement(
        "vocab_a1",
        "vocabulary",
        None,
        "A1 master",
        "Master every A1 word.",
        level="A1",
    ),
    _achievement(
        "vocab_a2",
        "vocabulary",
        None,
        "A2 master",
        "Master every A2 word.",
        level="A2",
    ),
    _achievement(
        "vocab_b1",
        "vocabulary",
        None,
        "B1 master",
        "Master every B1 word.",
        level="B1",
    ),
    _achievement(
        "accuracy_90",
        "accuracy",
        "bronze",
        "Steady aim",
        f"Get at least 90% of {ACCURACY_WINDOW} answers in a row right.",
        "best_accuracy",
        90,
        "%",
    ),
    _achievement(
        "accuracy_100",
        "accuracy",
        "gold",
        "Flawless",
        f"Answer {ACCURACY_WINDOW} words in a row correctly.",
        "best_accuracy",
        100,
        "%",
    ),
    _achievement(
        "rounds_1",
        "rounds",
        None,
        "First round",
        f"Finish a round of {MIN_ROUND_ANSWERS} or more answers.",
        "rounds",
        1,
    ),
    _achievement("rounds_10", "rounds", "bronze", "Ten rounds", "Finish 10 rounds.", "rounds", 10),
    _achievement("rounds_50", "rounds", "silver", "Fifty rounds", "Finish 50 rounds.", "rounds", 50),
    _achievement(
        "perfect_1",
        "rounds",
        None,
        "Perfect round",
        "Finish a round with every answer correct.",
        "perfect_rounds",
        1,
    ),
    _achievement(
        "perfect_10",
        "rounds",
        "bronze",
        "Ten perfect rounds",
        "Finish 10 rounds with every answer correct.",
        "perfect_rounds",
        10,
    ),
    _achievement(
        "perfect_25",
        "rounds",
        "silver",
        "Twenty-five perfect rounds",
        "Finish 25 rounds with every answer correct.",
        "perfect_rounds",
        25,
    ),
    _achievement("master_der", "articles", None, "Master of der", "Master 25 der words.", "mastered_der", 25),
    _achievement("master_die", "articles", None, "Master of die", "Master 25 die words.", "mastered_die", 25),
    _achievement("master_das", "articles", None, "Master of das", "Master 25 das words.", "mastered_das", 25),
    _achievement(
        "comeback_1",
        "comebacks",
        None,
        "Second chance",
        "Master a word you got wrong before.",
        "comebacks",
        1,
    ),
    _achievement(
        "comeback_10",
        "comebacks",
        "bronze",
        "Learning from mistakes",
        "Master 10 words you got wrong before.",
        "comebacks",
        10,
    ),
    _achievement(
        "comeback_50",
        "comebacks",
        "silver",
        "Never give up",
        "Master 50 words you got wrong before.",
        "comebacks",
        50,
    ),
    _achievement("level_5", "levels", "bronze", "Rising star", "Reach level 5.", "level", 5),
    _achievement("level_10", "levels", "silver", "Bright star", "Reach level 10.", "level", 10),
    _achievement("level_20", "levels", "gold", "Superstar", "Reach level 20.", "level", 20),
    _achievement("streak_3", "consistency", "bronze", "Three in a row", "Reach a 3-day streak.", "best_streak", 3),
    _achievement("streak_7", "consistency", "silver", "Full week", "Reach a 7-day streak.", "best_streak", 7),
    _achievement("streak_30", "consistency", "gold", "Habit", "Reach a 30-day streak.", "best_streak", 30),
]


def brief(achievement: dict) -> dict:
    """Return the part of an achievement that is sent when it is unlocked."""

    return {
        "id": achievement["id"],
        "group": achievement["group"],
        "tier": achievement["tier"],
        "name": achievement["name"],
        "description": achievement["description"],
    }


def best_accuracy(attempts, window: int = ACCURACY_WINDOW) -> float:
    """Return the best share of correct answers over any run of answers.

    The attempts must be in the order they were given. Fewer answers than
    the window give 0, so a lucky start cannot unlock anything.
    """

    results = [1 if attempt["is_correct"] else 0 for attempt in attempts]

    if len(results) < window:
        return 0.0

    current = sum(results[:window])
    best = current

    for index in range(window, len(results)):
        current += results[index] - results[index - window]
        best = max(best, current)

    return round(best / window * 100, 1)


def build_snapshot(replay: dict, attempts, rounds, words, points_total: int) -> dict:
    """Collect the numbers the achievements are checked against.

    The replay is the result of replay_points for the same history; the
    words are the vocabulary rows (id, article, level).
    """

    article_of = {word["id"]: word["article"] for word in words}
    level_of = {word["id"]: word["level"] for word in words}

    mastered = replay["mastered_words"]
    mastered_by_article = Counter(article_of[word_id] for word_id in mastered)
    mastered_in_level = Counter(
        level_of[word_id] for word_id in mastered if level_of[word_id]
    )
    words_in_level = Counter(word["level"] for word in words if word["level"])

    days = {
        attempt["day"]
        if "day" in attempt.keys()
        else date.fromisoformat(attempt["created_at"][:10])
        for attempt in attempts
    }

    counted_rounds = [
        round_row for round_row in rounds if round_row["total"] >= MIN_ROUND_ANSWERS
    ]

    return {
        "answers": len(attempts),
        "best_streak": streaks(days, max(days))[1] if days else 0,
        "mastered_words": len(mastered),
        "mastered_der": mastered_by_article["der"],
        "mastered_die": mastered_by_article["die"],
        "mastered_das": mastered_by_article["das"],
        "comebacks": replay["comebacks"],
        "rounds": len(counted_rounds),
        "perfect_rounds": sum(
            1 for round_row in counted_rounds if round_row["correct"] == round_row["total"]
        ),
        "best_accuracy": best_accuracy(attempts),
        "level": level_for_points(points_total),
        "words_in_level": dict(words_in_level),
        "mastered_in_level": dict(mastered_in_level),
    }


def evaluate(snapshot: dict) -> dict[str, dict]:
    """Check every achievement against a snapshot.

    Returns, for each achievement id, the current value, the target and
    whether the achievement is reached.
    """

    results = {}

    for achievement in ACHIEVEMENTS:
        if achievement["level"]:
            total = snapshot["words_in_level"].get(achievement["level"], 0)
            value = snapshot["mastered_in_level"].get(achievement["level"], 0)
            target = max(total, 1)
            reached = total >= 1 and value >= total
        else:
            value = snapshot[achievement["metric"]]
            target = achievement["target"]
            reached = value >= target

        results[achievement["id"]] = {
            "value": value,
            "target": target,
            "unlocked": reached,
        }

    return results