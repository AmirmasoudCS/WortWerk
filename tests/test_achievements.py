import random
from datetime import datetime, timedelta

from src.gamification.achievements import (
    ACCURACY_WINDOW,
    ACHIEVEMENTS,
    GROUPS,
    best_accuracy,
    brief,
    build_snapshot,
    evaluate,
)
from src.gamification.points import replay_points

START = datetime(2026, 12, 1, 12, 0, 0)


def at(days: int = 0, hours: int = 0) -> str:
    return (START + timedelta(days=days, hours=hours)).strftime("%Y-%m-%d %H:%M:%S")


def attempt(number: int, word_id: int, correct: bool, time: str) -> dict:
    return {
        "id": number,
        "word_id": word_id,
        "is_correct": int(correct),
        "created_at": time,
    }


def word(word_id: int, article: str = "der", level: str | None = "A1") -> dict:
    return {"id": word_id, "article": article, "level": level}


def snapshot_of(attempts=(), rounds=(), words=(), points=0) -> dict:
    attempts = list(attempts)
    rounds = list(rounds)

    return build_snapshot(replay_points(attempts, rounds), attempts, rounds, list(words), points)


def unlocked_ids(snapshot: dict) -> set[str]:
    return {
        achievement_id
        for achievement_id, result in evaluate(snapshot).items()
        if result["unlocked"]
    }


def snapshot_with(**values) -> dict:
    """An empty snapshot with some numbers changed."""

    snapshot = snapshot_of()
    snapshot.update(values)

    return snapshot


def test_achievement_ids_are_unique():
    ids = [achievement["id"] for achievement in ACHIEVEMENTS]

    assert len(ids) == len(set(ids))


def test_there_are_a_few_dozen_achievements():
    assert 20 <= len(ACHIEVEMENTS) <= 40


def test_every_achievement_belongs_to_a_known_group_and_every_group_is_used():
    group_ids = {group["id"] for group in GROUPS}

    assert {achievement["group"] for achievement in ACHIEVEMENTS} == group_ids


def test_tiers_are_known():
    assert {achievement["tier"] for achievement in ACHIEVEMENTS} <= {
        None,
        "bronze",
        "silver",
        "gold",
    }


def test_every_achievement_has_a_name_and_a_description():
    for achievement in ACHIEVEMENTS:
        assert achievement["name"].strip()
        assert achievement["description"].strip().endswith(".")


def test_higher_tiers_need_more():
    order = {None: 0, "bronze": 1, "silver": 2, "gold": 3}
    targets: dict[str, list[tuple[int, float]]] = {}

    for achievement in ACHIEVEMENTS:
        if achievement["metric"]:
            targets.setdefault(achievement["metric"], []).append(
                (order[achievement["tier"]], achievement["target"]),
            )

    for pairs in targets.values():
        assert [target for _, target in sorted(pairs)] == sorted(
            target for _, target in pairs
        )


def test_every_metric_exists_in_the_snapshot():
    snapshot = snapshot_of()

    for achievement in ACHIEVEMENTS:
        if achievement["metric"]:
            assert achievement["metric"] in snapshot


def test_a_user_without_history_has_nothing_unlocked():
    assert unlocked_ids(snapshot_of()) == set()


def test_brief_has_what_is_shown_when_unlocking():
    assert brief(ACHIEVEMENTS[0]) == {
        "id": "first_answer",
        "group": "answers",
        "tier": None,
        "name": "First steps",
        "description": "Answer your first word.",
    }


def test_best_accuracy_needs_a_full_window():
    attempts = [attempt(number, 1, True, at(hours=number)) for number in range(ACCURACY_WINDOW - 1)]

    assert best_accuracy(attempts) == 0.0
    assert best_accuracy([]) == 0.0


def test_best_accuracy_of_a_perfect_window():
    attempts = [attempt(number, 1, True, at(hours=number)) for number in range(ACCURACY_WINDOW)]

    assert best_accuracy(attempts) == 100.0


def test_best_accuracy_is_the_best_run_not_the_overall_average():
    bad = [attempt(number, 1, number % 2 == 0, at(hours=number)) for number in range(50)]
    good = [attempt(50 + number, 1, True, at(hours=50 + number)) for number in range(50)]

    assert best_accuracy(bad + good) == 100.0
    assert best_accuracy(bad) == 50.0


def test_best_accuracy_with_a_few_mistakes():
    results = [True] * 45 + [False] * 5
    attempts = [attempt(number, 1, ok, at(hours=number)) for number, ok in enumerate(results)]

    assert best_accuracy(attempts) == 90.0


def test_snapshot_counts_the_answers():
    attempts = [attempt(number, 1, True, at(hours=number)) for number in range(7)]

    assert snapshot_of(attempts, words=[word(1)])["answers"] == 7


def test_snapshot_counts_rounds_of_five_or_more_answers_only():
    rounds = [
        {"id": 1, "total": 10, "correct": 10},
        {"id": 2, "total": 4, "correct": 4},
        {"id": 3, "total": 5, "correct": 3},
    ]

    snapshot = snapshot_of(rounds=rounds)

    assert snapshot["rounds"] == 2
    assert snapshot["perfect_rounds"] == 1


def test_snapshot_counts_mastered_words_per_article():
    replay = {"mastered_words": [1, 2, 3, 4], "comebacks": 2}
    words = [
        word(1, "der"),
        word(2, "die"),
        word(3, "die"),
        word(4, "das"),
        word(5, "der"),
    ]

    snapshot = build_snapshot(replay, [], [], words, 0)

    assert snapshot["mastered_words"] == 4
    assert snapshot["mastered_der"] == 1
    assert snapshot["mastered_die"] == 2
    assert snapshot["mastered_das"] == 1
    assert snapshot["comebacks"] == 2


def test_snapshot_counts_the_words_and_mastered_words_of_each_level():
    replay = {"mastered_words": [1, 3], "comebacks": 0}
    words = [word(1, level="A1"), word(2, level="A1"), word(3, level="B1"), word(4, level=None)]

    snapshot = build_snapshot(replay, [], [], words, 0)

    assert snapshot["words_in_level"] == {"A1": 2, "B1": 1}
    assert snapshot["mastered_in_level"] == {"A1": 1, "B1": 1}


def test_snapshot_level_comes_from_the_points():
    assert snapshot_of(points=99)["level"] == 1
    assert snapshot_of(points=100)["level"] == 2


def test_real_history_masters_a_word_and_unlocks_the_first_mastery():
    attempts = [
        attempt(1, 1, True, at(days=0)),
        attempt(2, 1, True, at(days=1)),
        attempt(3, 1, True, at(days=4)),
    ]

    snapshot = snapshot_of(attempts, words=[word(1, "die")])

    assert snapshot["mastered_words"] == 1
    assert snapshot["mastered_die"] == 1
    assert {"first_answer", "mastered_1"} <= unlocked_ids(snapshot)


def test_a_threshold_unlocks_exactly_at_its_target():
    assert "answers_100" not in unlocked_ids(snapshot_with(answers=99))
    assert "answers_100" in unlocked_ids(snapshot_with(answers=100))
    assert "answers_100" in unlocked_ids(snapshot_with(answers=101))


def test_tiers_unlock_one_after_the_other():
    assert unlocked_ids(snapshot_with(answers=100)) >= {"first_answer", "answers_100"}
    assert "answers_500" not in unlocked_ids(snapshot_with(answers=100))
    assert "answers_2000" in unlocked_ids(snapshot_with(answers=2000))


def test_accuracy_achievements_need_90_and_100_percent():
    assert "accuracy_90" not in unlocked_ids(snapshot_with(best_accuracy=89.9))
    assert "accuracy_90" in unlocked_ids(snapshot_with(best_accuracy=90.0))
    assert "accuracy_100" not in unlocked_ids(snapshot_with(best_accuracy=96.0))
    assert "accuracy_100" in unlocked_ids(snapshot_with(best_accuracy=100.0))


def test_level_achievements_follow_the_level():
    assert "level_5" not in unlocked_ids(snapshot_with(level=4))
    assert "level_5" in unlocked_ids(snapshot_with(level=5))


def test_a_small_vocabulary_level_can_be_completed():
    small = snapshot_with(words_in_level={"A1": 3}, mastered_in_level={"A1": 3})

    assert "vocab_a1" in unlocked_ids(small)
    assert evaluate(small)["vocab_a1"]["target"] == 3


def test_a_vocabulary_level_needs_every_word_mastered():
    almost = snapshot_with(words_in_level={"A1": 12}, mastered_in_level={"A1": 11})
    done = snapshot_with(words_in_level={"A1": 12}, mastered_in_level={"A1": 12})

    assert "vocab_a1" not in unlocked_ids(almost)
    assert evaluate(almost)["vocab_a1"]["value"] == 11
    assert evaluate(almost)["vocab_a1"]["target"] == 12
    assert "vocab_a1" in unlocked_ids(done)


def test_a_vocabulary_level_without_words_stays_locked():
    snapshot = snapshot_with(words_in_level={}, mastered_in_level={})

    assert "vocab_b1" not in unlocked_ids(snapshot)
    assert evaluate(snapshot)["vocab_b1"]["target"] == 1


def test_the_vocabulary_descriptions_have_no_minimum():
    descriptions = {
        achievement["id"]: achievement["description"] for achievement in ACHIEVEMENTS
    }

    assert descriptions["vocab_a1"] == "Master every A1 word."
    assert "at least" not in descriptions["vocab_a2"]
    assert "at least" not in descriptions["vocab_b1"]


def test_more_history_never_takes_an_unlock_away():
    generator = random.Random(5)
    words = [word(number, generator.choice(["der", "die", "das"]), "A1") for number in range(1, 8)]

    for _ in range(40):
        time = START
        attempts = []

        for number in range(1, generator.randint(5, 120)):
            time += timedelta(hours=generator.choice([1, 5, 30, 90]))
            attempts.append(
                attempt(
                    number,
                    generator.randint(1, 7),
                    generator.random() < 0.7,
                    time.strftime("%Y-%m-%d %H:%M:%S"),
                )
            )

        rounds = [{"id": 1, "total": 10, "correct": generator.randint(0, 10)}]
        half = len(attempts) // 2

        earlier = replay_points(attempts[:half], [])
        later = replay_points(attempts, rounds)

        before = unlocked_ids(
            build_snapshot(earlier, attempts[:half], [], words, earlier["total"]),
        )
        after = unlocked_ids(
            build_snapshot(later, attempts, rounds, words, later["total"]),
        )

        assert before <= after