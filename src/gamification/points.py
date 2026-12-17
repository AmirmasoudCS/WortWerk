from datetime import datetime

from src.gamification.rules import (
    EXTRA_PRACTICE,
    EXTRA_PRACTICE_COOLDOWN,
    FIRST_ANSWER_CORRECT,
    FIRST_ANSWER_WRONG,
    MASTERY_BONUS,
    MIN_ROUND_ANSWERS,
    PERFECT_ROUND,
    POINT_SOURCES,
    REVIEW_BASE,
    REVIEW_MAX,
    ROUND_FINISHED,
)
from src.progress.srs import TIMESTAMP_FORMAT, apply_answer, is_due

MASTERY_STREAK = 3


def replay_points(attempts, rounds) -> dict:
    """Work out a user's points by replaying their whole history.

    The attempts must be ordered oldest first, like for the review
    schedule. Nothing is stored: the same history always gives the same
    points, and old history counts as soon as the rules exist. Points
    are never negative. Besides the total, the result lists the points
    of every answer and round (with the parts they are made of), the
    total per source, the words in the order they were first mastered
    and the number of comebacks (words mastered after a wrong answer).
    """

    states: dict[int, dict] = {}
    recent: dict[int, list[bool]] = {}
    last_extra: dict[int, datetime] = {}
    mastered: set[int] = set()
    mastered_order: list[int] = []
    had_wrong: set[int] = set()
    comebacks = 0

    answers = []

    for attempt in attempts:
        word_id = attempt["word_id"]
        correct = bool(attempt["is_correct"])
        answered_at = datetime.strptime(
            attempt["created_at"],
            TIMESTAMP_FORMAT,
        )

        state = states.get(word_id)
        parts: dict[str, int] = {}

        if state is None:
            parts["first_answers"] = (
                FIRST_ANSWER_CORRECT if correct else FIRST_ANSWER_WRONG
            )
        elif correct and is_due(state, answered_at):
            parts["reviews"] = min(REVIEW_BASE + state["box"], REVIEW_MAX)
        elif correct:
            previous = last_extra.get(word_id)

            if previous is None or (
                answered_at - previous >= EXTRA_PRACTICE_COOLDOWN
            ):
                parts["extra_practice"] = EXTRA_PRACTICE
                last_extra[word_id] = answered_at

        if not correct:
            had_wrong.add(word_id)

        history = recent.setdefault(word_id, [])
        history.append(correct)
        del history[:-MASTERY_STREAK]

        if (
            len(history) == MASTERY_STREAK
            and all(history)
            and word_id not in mastered
        ):
            mastered.add(word_id)
            mastered_order.append(word_id)
            parts["mastery"] = MASTERY_BONUS

            if word_id in had_wrong:
                comebacks += 1

        if "quest_points" in attempt.keys() and attempt["quest_points"]:
            parts["quests"] = attempt["quest_points"]

        states[word_id] = apply_answer(state, answered_at, correct)

        answers.append(
            {
                "attempt_id": attempt["id"],
                "points": sum(parts.values()),
                "parts": parts,
            }
        )

    round_awards = []

    for round_row in rounds:
        points = 0

        if round_row["total"] >= MIN_ROUND_ANSWERS:
            points += ROUND_FINISHED

            if round_row["correct"] == round_row["total"]:
                points += PERFECT_ROUND

        round_awards.append(
            {
                "round_id": round_row["id"],
                "points": points,
                "parts": {"rounds": points} if points else {},
            }
        )

    breakdown = dict.fromkeys(POINT_SOURCES, 0)

    for entry in answers + round_awards:
        for source, points in entry["parts"].items():
            breakdown[source] += points

    return {
        "total": sum(breakdown.values()),
        "breakdown": breakdown,
        "mastered_words": mastered_order,
        "comebacks": comebacks,
        "answers": answers,
        "rounds": round_awards,
    }