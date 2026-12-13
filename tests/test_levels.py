import pytest

from src.gamification.levels import (
    level_for_points,
    level_progress,
    points_for_level,
)


@pytest.mark.parametrize(
    "level, points",
    [(1, 0), (2, 100), (3, 300), (4, 600), (5, 1000), (10, 4500)],
)
def test_points_needed_for_a_level(level, points):
    assert points_for_level(level) == points


@pytest.mark.parametrize(
    "points, level",
    [
        (0, 1),
        (1, 1),
        (99, 1),
        (100, 2),
        (299, 2),
        (300, 3),
        (4499, 9),
        (4500, 10),
        (1_000_000, 141),
    ],
)
def test_level_for_points(points, level):
    assert level_for_points(points) == level


def test_negative_points_are_level_one():
    assert level_for_points(-50) == 1
    assert level_progress(-50)["points_into_level"] == 0


def test_every_level_starts_exactly_at_its_threshold():
    for level in range(1, 300):
        assert level_for_points(points_for_level(level)) == level

        if level > 1:
            assert level_for_points(points_for_level(level) - 1) == level - 1


def test_levels_never_go_down_with_more_points():
    levels = [level_for_points(points) for points in range(0, 5000)]

    assert levels == sorted(levels)


def test_levels_get_further_apart():
    sizes = [
        points_for_level(level + 1) - points_for_level(level)
        for level in range(1, 50)
    ]

    assert sizes == sorted(sizes)
    assert len(set(sizes)) == len(sizes)


def test_progress_inside_a_level():
    assert level_progress(120) == {
        "level": 2,
        "level_start": 100,
        "next_level_at": 300,
        "points_into_level": 20,
        "points_to_next": 180,
    }


def test_progress_at_the_start():
    progress = level_progress(0)

    assert progress["level"] == 1
    assert progress["points_into_level"] == 0
    assert progress["points_to_next"] == 100


def test_progress_exactly_at_a_threshold():
    progress = level_progress(300)

    assert progress["level"] == 3
    assert progress["points_into_level"] == 0
    assert progress["points_to_next"] == 300