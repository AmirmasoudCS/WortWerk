import random
from datetime import datetime, timedelta

from src.gamification.points import replay_points
from src.gamification.rules import (
    MASTERY_BONUS,
    POINT_RULES,
    POINT_SOURCES,
    REVIEW_BASE,
    REVIEW_MAX,
)

START = datetime(2026, 12, 1, 12, 0, 0)


def at(days: int = 0, hours: int = 0) -> str:
    return (START + timedelta(days=days, hours=hours)).strftime("%Y-%m-%d %H:%M:%S")


def attempts(*items):
    """Build attempt rows from (word_id, correct, time) triples."""

    return [
        {"id": number, "word_id": word_id, "is_correct": int(correct), "created_at": time}
        for number, (word_id, correct, time) in enumerate(items, start=1)
    ]


def parts_of(rows):
    return [answer["parts"] for answer in replay_points(rows, [])["answers"]]


def test_no_history_gives_no_points():
    result = replay_points([], [])

    assert result["total"] == 0
    assert result["answers"] == []
    assert result["rounds"] == []
    assert result["breakdown"] == dict.fromkeys(POINT_SOURCES, 0)


def test_first_correct_answer_to_a_word():
    assert parts_of(attempts((1, True, at()))) == [{"first_answers": 10}]


def test_first_wrong_answer_to_a_word_still_earns_a_little():
    assert parts_of(attempts((1, False, at()))) == [{"first_answers": 3}]


def test_later_wrong_answers_earn_nothing():
    rows = attempts((1, False, at()), (1, False, at(hours=1)), (1, False, at(hours=2)))

    assert parts_of(rows) == [{"first_answers": 3}, {}, {}]


def test_every_word_has_its_own_first_answer():
    rows = attempts((1, True, at()), (2, True, at(hours=1)))

    assert parts_of(rows) == [{"first_answers": 10}, {"first_answers": 10}]


def test_correct_review_of_a_due_word_pays_more_for_higher_stages():
    rows = attempts(
        (1, True, at(days=0)),
        (1, True, at(days=1)),
        (1, True, at(days=4)),
    )

    first, second, third = parts_of(rows)

    assert first == {"first_answers": 10}
    assert second == {"reviews": 5}
    assert third == {"reviews": 6, "mastery": MASTERY_BONUS}


def test_review_points_stop_at_the_maximum(monkeypatch):
    monkeypatch.setattr("src.gamification.engine.FSRS_START", datetime(2100, 1, 1))
    days = [0, 1, 4, 11, 25, 55, 115, 175]
    rows = attempts(*[(1, True, at(days=day)) for day in days])

    reviews = [part.get("reviews") for part in parts_of(rows)]

    assert reviews[-2:] == [REVIEW_MAX, REVIEW_MAX]
    assert max(value for value in reviews if value) == REVIEW_MAX


def test_extra_practice_earns_a_point_once_a_day():
    rows = attempts(
        (1, False, at()),
        (1, True, at(hours=1)),
        (1, True, at(hours=26)),
        (1, True, at(hours=27)),
        (1, True, at(hours=28)),
        (1, True, at(hours=52)),
    )

    assert parts_of(rows) == [
        {"first_answers": 3},
        {"reviews": 4},
        {"reviews": 5},
        {"extra_practice": 1, "mastery": MASTERY_BONUS},
        {},
        {"extra_practice": 1},
    ]


def test_a_wrong_answer_never_earns_extra_practice_points():
    rows = attempts((1, True, at()), (1, False, at(hours=1)))

    assert parts_of(rows)[1] == {}


def test_extra_practice_does_not_push_the_next_review_away():
    rows = attempts(
        (1, True, at(days=0)),
        (1, True, at(hours=2)),
        (1, True, at(days=1)),
    )

    assert parts_of(rows)[2]["reviews"] == 5


def test_mastery_is_paid_after_three_correct_answers_in_a_row():
    rows = attempts(
        (1, True, at(days=0)),
        (1, True, at(days=1)),
        (1, False, at(days=4)),
        (1, True, at(days=5)),
        (1, True, at(days=8)),
    )

    assert all("mastery" not in part for part in parts_of(rows))

    rows += attempts((1, True, at(days=20)))[:1]
    rows[-1]["id"] = 6

    assert "mastery" in parts_of(rows)[-1]


def test_mastery_is_paid_only_once_per_word():
    days = [0, 1, 4, 5, 6, 9, 20, 21, 30]
    results = [True, True, True, False, True, True, True, True, True]
    rows = attempts(*[(1, ok, at(days=day)) for ok, day in zip(results, days)])

    assert sum("mastery" in part for part in parts_of(rows)) == 1


def test_mastery_is_paid_for_each_word():
    rows = attempts(
        (1, True, at(days=0)),
        (2, True, at(days=0, hours=1)),
        (1, True, at(days=1)),
        (2, True, at(days=1, hours=1)),
        (1, True, at(days=4)),
        (2, True, at(days=4, hours=1)),
    )

    assert sum("mastery" in part for part in parts_of(rows)) == 2


def test_rounds_pay_a_bonus_for_five_or_more_answers():
    result = replay_points(
        [],
        [
            {"id": 1, "total": 5, "correct": 3},
            {"id": 2, "total": 4, "correct": 4},
            {"id": 3, "total": 10, "correct": 10},
        ],
    )

    assert [entry["points"] for entry in result["rounds"]] == [5, 0, 10]
    assert result["rounds"][0]["parts"] == {"rounds": 5}
    assert result["rounds"][1]["parts"] == {}
    assert result["rounds"][2]["round_id"] == 3
    assert result["total"] == 15
    assert result["breakdown"]["rounds"] == 15


def test_total_is_the_sum_of_answers_and_rounds():
    rows = attempts((1, True, at()), (2, False, at(hours=1)))

    result = replay_points(rows, [{"id": 1, "total": 5, "correct": 5}])

    assert result["total"] == 10 + 3 + 10
    assert result["breakdown"]["first_answers"] == 13
    assert result["breakdown"]["rounds"] == 10
    assert sum(result["breakdown"].values()) == result["total"]


def test_answers_keep_their_ids_in_order():
    rows = attempts((1, True, at()), (2, True, at(hours=1)))

    result = replay_points(rows, [])

    assert [answer["attempt_id"] for answer in result["answers"]] == [1, 2]


def test_the_same_history_always_gives_the_same_points():
    rows = attempts((1, True, at()), (1, True, at(days=1)), (2, False, at(days=2)))
    rounds = [{"id": 1, "total": 5, "correct": 4}]

    assert replay_points(rows, rounds) == replay_points(rows, rounds)


def test_points_are_never_negative_whatever_the_history():
    generator = random.Random(11)

    for _ in range(100):
        time = START
        rows = []

        for number in range(1, generator.randint(1, 60) + 1):
            time += timedelta(minutes=generator.choice([1, 30, 600, 1500, 4000]))
            rows.append(
                {
                    "id": number,
                    "word_id": generator.randint(1, 4),
                    "is_correct": int(generator.random() < 0.6),
                    "created_at": time.strftime("%Y-%m-%d %H:%M:%S"),
                }
            )

        result = replay_points(rows, [])

        assert all(answer["points"] >= 0 for answer in result["answers"])
        assert result["total"] == sum(answer["points"] for answer in result["answers"])
        assert sum(result["breakdown"].values()) == result["total"]


def test_a_wrong_answer_never_lowers_the_total():
    good = attempts((1, True, at()), (2, True, at(hours=1)))
    worse = good + attempts((1, False, at(hours=2)))[:1]
    worse[-1]["id"] = 3

    assert replay_points(worse, [])["total"] >= replay_points(good, [])["total"]


def test_the_rules_shown_to_users_cover_every_source():
    assert [rule["source"] for rule in POINT_RULES] == list(POINT_SOURCES)
    assert "+10" in POINT_RULES[0]["points"]
    assert "+3" in POINT_RULES[0]["points"]
    assert "+25" in POINT_RULES[3]["points"]


def test_replay_lists_the_mastered_words_in_the_order_they_were_mastered():
    rows = attempts(
        (1, True, at(days=0)),
        (2, True, at(days=0, hours=1)),
        (2, True, at(days=1, hours=1)),
        (1, True, at(days=1)),
        (2, True, at(days=4, hours=1)),
        (1, True, at(days=4)),
    )

    assert replay_points(rows, [])["mastered_words"] == [2, 1]


def test_replay_lists_a_mastered_word_once():
    days = [0, 1, 4, 5, 6, 9, 20]
    rows = attempts(*[(1, True, at(days=day)) for day in days])

    assert replay_points(rows, [])["mastered_words"] == [1]


def test_a_comeback_is_a_word_mastered_after_a_wrong_answer():
    rows = attempts(
        (1, False, at(days=0)),
        (1, True, at(days=0, hours=1)),
        (1, True, at(days=1, hours=2)),
        (1, True, at(days=5)),
        (2, True, at(days=0)),
        (2, True, at(days=1)),
        (2, True, at(days=4)),
    )

    result = replay_points(rows, [])

    assert result["mastered_words"] == [2, 1] or result["mastered_words"] == [1, 2]
    assert result["comebacks"] == 1


def test_no_comebacks_without_mastery_or_wrong_answers():
    rows = attempts((1, False, at()), (1, True, at(hours=1)))

    assert replay_points(rows, [])["comebacks"] == 0
    assert replay_points([], [])["comebacks"] == 0
    assert replay_points([], [])["mastered_words"] == []


# ---------- the switch from the box schedule to FSRS ----------


def test_review_points_follow_the_stage_after_the_start(monkeypatch):
    """From the start date on, a correct review of a due word earns 4 plus its stage."""

    monkeypatch.setattr("src.gamification.engine.FSRS_START", datetime(2000, 1, 1))
    first = replay_points(attempts((1, True, at())), [])
    due = first["answers"][0]

    rows = attempts((1, True, at()), (1, True, at(days=4)))
    reviews = [part.get("reviews") for part in parts_of(rows)]

    assert due["parts"] == {"first_answers": 10}
    assert reviews == [None, REVIEW_BASE + 1]


def test_points_for_answers_before_the_start_never_change(monkeypatch):
    """Moving the start date does not change what old answers earned."""

    days = [0, 1, 4, 11, 25, 40]
    rows = attempts(*[(1, number != 3, at(days=day)) for number, day in enumerate(days)])

    monkeypatch.setattr("src.gamification.engine.FSRS_START", datetime(2100, 1, 1))
    original = replay_points(rows, [])["answers"]

    monkeypatch.setattr("src.gamification.engine.FSRS_START", datetime(2026, 12, 20, 12))
    switched = replay_points(rows, [])["answers"]

    assert original[:4] == switched[:4]