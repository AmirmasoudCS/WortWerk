import json
import random
from datetime import datetime, timedelta

import pytest

from src.gamification.achievements import build_snapshot
from src.gamification.engine import STATE_VERSION, PointsEngine
from src.gamification.points import replay_points
from src.gamification.repository import GamificationRepository
from src.progress.repository import ProgressRepository
from tests.helpers import add_attempt

WORDS = [
    {"id": number, "article": ("der", "die", "das")[number % 3], "level": "A1" if number < 25 else "A2"}
    for number in range(1, 41)
]
START = datetime(2026, 11, 1, 8, 0, 0)


def random_history(seed: int, size: int):
    """Return answers and rounds with gaps from minutes to days between them."""

    rng = random.Random(seed)
    moment = START
    attempts, rounds = [], []

    for number in range(1, size + 1):
        moment += timedelta(minutes=rng.choice([1, 1, 2, 30, 600, 3000]))
        attempts.append(
            {
                "id": number,
                "word_id": rng.randint(1, 40),
                "is_correct": rng.random() < 0.7,
                "created_at": moment.strftime("%Y-%m-%d %H:%M:%S"),
                "quest_points": rng.choice([None, None, None, None, 5]),
            }
        )

        if number % 17 == 0:
            total = rng.choice([3, 5, 10])
            rounds.append({"id": len(rounds) + 1, "total": total, "correct": rng.choice([total, total - 1])})

    return attempts, rounds


@pytest.mark.parametrize("seed", range(12))
def test_continuing_a_saved_state_equals_replaying_everything(seed):
    """Saving and loading the state between answers never changes the result."""

    attempts, rounds = random_history(seed, 160)
    engine = PointsEngine()
    entries = []

    for number, attempt in enumerate(attempts):
        # Save and load the state, like the live app does between requests.
        engine = PointsEngine(json.loads(json.dumps(engine.state)))
        entries.append(engine.apply_attempt(attempt))

    for round_row in rounds:
        engine = PointsEngine(json.loads(json.dumps(engine.state)))
        engine.apply_round(round_row)

    replay = replay_points(attempts, rounds)

    assert engine.total == replay["total"]
    assert engine.state["breakdown"] == replay["breakdown"]
    assert engine.state["mastered_order"] == replay["mastered_words"]
    assert engine.state["comebacks"] == replay["comebacks"]
    assert entries == replay["answers"]
    assert engine.snapshot(WORDS) == build_snapshot(replay, attempts, rounds, WORDS, replay["total"])


def test_the_state_is_plain_json_data():
    """The state can be saved as JSON and a fresh engine has the current version."""

    engine = PointsEngine()
    engine.apply_attempt(random_history(1, 1)[0][0])

    assert json.loads(json.dumps(engine.state)) == engine.state
    assert engine.state["version"] == STATE_VERSION


def test_a_copy_does_not_change_the_original():
    """The copy used for the before-and-after check is independent."""

    engine = PointsEngine()
    engine.apply_attempt(random_history(1, 1)[0][0])
    earlier = engine.copy()
    engine.apply_attempt(random_history(1, 2)[0][1])

    assert earlier.state["answers"] == 1 and engine.state["answers"] == 2


def test_live_repository_matches_the_replay_after_every_answer(db, words, user_id):
    """After each answer, the saved state gives the same total as a full replay."""

    gamification = GamificationRepository(db)
    progress = ProgressRepository(db)
    ids = [row["id"] for row in db.fetch_all("SELECT id FROM vocabulary ORDER BY id")]
    rng = random.Random(7)
    moment = START

    for number in range(1, 80):
        moment += timedelta(minutes=rng.choice([1, 5, 700, 2000]))
        add_attempt(db, user_id, rng.choice(ids), rng.random() < 0.7, moment.strftime("%Y-%m-%d %H:%M:%S"))
        award = gamification.award_answer(user_id)

        if number % 10 == 0:
            progress.record_round(user_id, "regular", 10, 10, 30000)
            award = gamification.award_round(user_id)

        attempts, rounds, _ = gamification._load(user_id)
        replay = replay_points(attempts, rounds)

        assert award["points_total"] == replay["total"]

    assert gamification.get_summary(user_id)["breakdown"] == replay["breakdown"]


def test_a_changed_version_rebuilds_the_state(db, words, user_id):
    """An old saved state is replaced by one built from the history."""

    gamification = GamificationRepository(db)
    ids = [row["id"] for row in db.fetch_all("SELECT id FROM vocabulary")]

    for number in range(6):
        add_attempt(db, user_id, ids[number % len(ids)], True, f"2026-11-0{number + 1} 10:00:00")

    total = gamification.get_summary(user_id)["points"]
    db.execute("UPDATE user_points_state SET version = 0, state = '{}'")

    assert gamification.get_summary(user_id)["points"] == total
    assert db.fetch_one("SELECT COUNT(*) AS count FROM answer_awards")["count"] == 6


def test_states_are_kept_apart_and_deleted_with_the_user(db, words, user_id, other_user_id):
    """Each user has their own state, and deleting a user removes it."""

    gamification = GamificationRepository(db)
    word_id = db.fetch_one("SELECT id FROM vocabulary")["id"]
    add_attempt(db, user_id, word_id, True, "2026-11-01 10:00:00")

    assert gamification.get_summary(user_id)["points"] > 0
    assert gamification.get_summary(other_user_id)["points"] == 0

    db.execute("DELETE FROM users WHERE id = ?", (user_id,))

    assert db.fetch_one("SELECT COUNT(*) AS count FROM user_points_state WHERE user_id = ?", (user_id,))["count"] == 0
    assert db.fetch_one("SELECT COUNT(*) AS count FROM answer_awards")["count"] == 0