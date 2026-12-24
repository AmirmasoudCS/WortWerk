from src.gamification.engine import MASTERY_STREAK, PointsEngine  # noqa: F401


def replay_points(attempts, rounds) -> dict:
    """Work out a user's points by replaying their whole history.

    The attempts must be ordered oldest first, like for the review
    schedule. Nothing is stored: the same history always gives the same
    points, and old history counts as soon as the rules exist. Points
    are never negative. Besides the total, the result lists the points
    of every answer and round (with the parts they are made of), the
    total per source, the words in the order they were first mastered
    and the number of comebacks (words mastered after a wrong answer).

    The live app continues a saved PointsEngine instead; this function
    is the reference that the saved state is checked against.
    """

    engine = PointsEngine()
    answers = [engine.apply_attempt(attempt) for attempt in attempts]
    round_awards = [engine.apply_round(round_row) for round_row in rounds]

    return {
        "total": engine.total,
        "breakdown": dict(engine.state["breakdown"]),
        "mastered_words": list(engine.state["mastered_order"]),
        "comebacks": engine.state["comebacks"],
        "answers": answers,
        "rounds": round_awards,
    }