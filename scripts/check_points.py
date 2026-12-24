import argparse
import sys

from src.database.database import Database
from src.gamification.points import replay_points
from src.gamification.repository import GamificationRepository


def find_mismatches(db: Database) -> list[dict]:
    """Compare every user's saved points with a full replay of their history."""

    repository = GamificationRepository(db)
    mismatches = []

    for user in db.fetch_all("SELECT id, username FROM users ORDER BY id"):
        saved = repository.get_summary(user["id"])["points"]
        attempts, rounds, _ = repository._load(user["id"])
        replayed = replay_points(attempts, rounds)["total"]

        if saved != replayed:
            mismatches.append({"user": user["username"], "saved": saved, "replayed": replayed})

    return mismatches


def rebuild(db: Database) -> None:
    """Forget the saved states; each user's is rebuilt on their next request."""

    db.execute("DELETE FROM user_points_state")


def main() -> int:
    """Check the saved points of all users, and optionally rebuild them."""

    parser = argparse.ArgumentParser(description="Check the saved points against a replay.")
    parser.add_argument("--rebuild", action="store_true", help="Delete all saved states.")
    arguments = parser.parse_args()

    with Database() as db:
        if arguments.rebuild:
            rebuild(db)
            print("Saved states deleted; they are rebuilt on each user's next request.")
            return 0

        mismatches = find_mismatches(db)

    for item in mismatches:
        print(f"{item['user']}: saved {item['saved']}, replay {item['replayed']}")

    print("All saved points match the replay." if not mismatches else "Mismatches found.")
    return 1 if mismatches else 0


if __name__ == "__main__":
    sys.exit(main())