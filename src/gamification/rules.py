from datetime import timedelta

# Points. Changing these after release changes every user's totals.
FIRST_ANSWER_CORRECT = 10
FIRST_ANSWER_WRONG = 3
REVIEW_BASE = 4
REVIEW_MAX = 10
EXTRA_PRACTICE = 1
EXTRA_PRACTICE_COOLDOWN = timedelta(hours=24)
MASTERY_BONUS = 25
MIN_ROUND_ANSWERS = 5
ROUND_FINISHED = 5
PERFECT_ROUND = 5
QUEST_POINTS = 5

# Daily quests: id, name and target.
DAILY_QUESTS = (
    ("answers", "Answer 15 words", 15),
    ("reviews", "Get 5 due reviews right", 5),
    ("in_a_row", "Get 5 answers right in a row", 5),
)
WEEKLY_QUEST_POINTS = 15

# Weekly quests (Monday to Sunday): id, name and target.
WEEKLY_QUESTS = (
    ("week_days", "Practise on 4 days", 4),
    ("week_answers", "Answer 100 words", 100),
    ("week_reviews", "Get 25 due reviews right", 25),
)

# Level n needs LEVEL_STEP * n * (n - 1) points.
LEVEL_STEP = 50

# Where points come from, in the order they are shown.
POINT_SOURCES = (
    "first_answers",
    "reviews",
    "extra_practice",
    "mastery",
    "rounds",
    "quests",
)

# The rules as shown to the user on the profile.
POINT_RULES = [
    {
        "source": "first_answers",
        "label": "First answer to a word",
        "points": (
            f"+{FIRST_ANSWER_CORRECT} if correct, "
            f"+{FIRST_ANSWER_WRONG} if wrong"
        ),
    },
    {
        "source": "reviews",
        "label": "Correct review of a word that is due",
        "points": (
            f"+{REVIEW_BASE} to +{REVIEW_MAX}, "
            f"more for higher review stages"
        ),
    },
    {
        "source": "extra_practice",
        "label": "Correct extra practice of a word that is not due",
        "points": f"+{EXTRA_PRACTICE}, once a day per word",
    },
    {
        "source": "mastery",
        "label": "Word mastered for the first time",
        "points": f"+{MASTERY_BONUS}",
    },
    {
        "source": "rounds",
        "label": f"Finished round of {MIN_ROUND_ANSWERS}+ answers",
        "points": (
            f"+{ROUND_FINISHED}, +{PERFECT_ROUND} more "
            f"if every answer is correct"
        ),
    },
    {
        "source": "quests",
        "label": "Daily or weekly quest completed",
        "points": f"+{QUEST_POINTS} daily, +{WEEKLY_QUEST_POINTS} weekly",
    },
]