import math

from src.gamification.rules import LEVEL_STEP


def points_for_level(level: int) -> int:
    """Return the points needed to reach a level (level 1 needs none)."""

    return LEVEL_STEP * level * (level - 1)


def level_for_points(points: int) -> int:
    """Return the level a number of points reaches."""

    points = max(0, points)
    level = max(1, int((1 + math.sqrt(1 + 4 * points / LEVEL_STEP)) / 2))

    # Guard against rounding in the square root.
    while points_for_level(level + 1) <= points:
        level += 1

    while level > 1 and points_for_level(level) > points:
        level -= 1

    return level


def level_progress(points: int) -> dict:
    """Return the level and how far the user is towards the next one."""

    points = max(0, points)
    level = level_for_points(points)
    level_start = points_for_level(level)
    next_level_at = points_for_level(level + 1)

    return {
        "level": level,
        "level_start": level_start,
        "next_level_at": next_level_at,
        "points_into_level": points - level_start,
        "points_to_next": next_level_at - points,
    }