from scripts.check_points import find_mismatches, rebuild
from src.gamification.repository import GamificationRepository
from tests.helpers import add_attempt


def test_matching_points_are_reported_as_fine(db, words, user_id):
    """A user whose saved state is correct causes no mismatch."""

    word_id = db.fetch_one("SELECT id FROM vocabulary")["id"]
    add_attempt(db, user_id, word_id, True, "2026-11-01 10:00:00")
    GamificationRepository(db).award_answer(user_id)

    assert find_mismatches(db) == []


def test_a_wrong_saved_state_is_found_and_rebuilt(db, words, user_id):
    """Damaged points are reported, and a rebuild repairs them."""

    word_id = db.fetch_one("SELECT id FROM vocabulary")["id"]
    add_attempt(db, user_id, word_id, True, "2026-11-01 10:00:00")
    GamificationRepository(db).award_answer(user_id)
    db.execute(
        "UPDATE user_points_state SET state = replace(state, '\"first_answers\": 10', '\"first_answers\": 99')"
    )

    assert [item["saved"] for item in find_mismatches(db)] == [99]

    rebuild(db)

    assert find_mismatches(db) == []