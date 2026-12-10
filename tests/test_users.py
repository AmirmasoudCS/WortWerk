import pytest

from src.users.repository import (
    DuplicateUserError,
    IncorrectPasswordError,
    InvalidPasswordError,
    InvalidUsernameError,
    UserNotFoundError,
)
from tests.helpers import add_attempt


def test_create_user_stores_profile(users):
    """A new profile can be read back."""

    user_id = users.create_user("anna", "geheim123", "Anna K.")
    user = users.get_user(user_id)

    assert user["username"] == "anna"
    assert user["display_name"] == "Anna K."
    assert user["created_at"]


def test_display_name_defaults_to_username(users):
    """Without a display name, the username is used."""

    user_id = users.create_user("anna", "geheim123")

    assert users.get_user(user_id)["display_name"] == "anna"


def test_username_is_trimmed(users):
    """Spaces around a username are removed."""

    user_id = users.create_user("  anna  ", "geheim123")

    assert users.get_user(user_id)["username"] == "anna"


def test_duplicate_username_is_rejected(users):
    """A username can only be used once."""

    users.create_user("anna", "geheim123")

    with pytest.raises(DuplicateUserError):
        users.create_user("anna", "anderes456")


def test_duplicate_check_ignores_case(users):
    """'Anna' and 'anna' are the same username."""

    users.create_user("anna", "geheim123")

    with pytest.raises(DuplicateUserError):
        users.create_user("ANNA", "geheim123")


@pytest.mark.parametrize(
    "username",
    ["", "ab", "has space", "x" * 21, "ümlaut", "semi;colon"],
)
def test_invalid_usernames_are_rejected(users, username):
    """Usernames need 3-20 letters, digits or underscores."""

    with pytest.raises(InvalidUsernameError):
        users.create_user(username, "geheim123")


def test_short_password_is_rejected(users):
    """Passwords need at least 8 characters."""

    with pytest.raises(InvalidPasswordError):
        users.create_user("anna", "kurz")


def test_authenticate_with_correct_password(users):
    """The right password returns the user."""

    user_id = users.create_user("anna", "geheim123")
    user = users.authenticate("anna", "geheim123")

    assert user is not None
    assert user["id"] == user_id


def test_authenticate_ignores_username_case_and_spaces(users):
    """Login is forgiving about case and surrounding spaces."""

    user_id = users.create_user("anna", "geheim123")
    user = users.authenticate("  ANNA ", "geheim123")

    assert user is not None
    assert user["id"] == user_id


def test_authenticate_with_wrong_password(users):
    """A wrong password returns nothing."""

    users.create_user("anna", "geheim123")

    assert users.authenticate("anna", "falsch1234") is None


def test_authenticate_unknown_user(users):
    """An unknown username returns nothing."""

    assert users.authenticate("niemand", "geheim123") is None


def test_password_is_not_stored_in_plain_text(users):
    """Only a salted hash is stored."""

    user_id = users.create_user("anna", "geheim123")
    stored = users.get_user(user_id)["password_hash"]

    assert "geheim123" not in stored
    assert stored.startswith("scrypt$")


def test_same_password_gives_different_hashes(users):
    """Each hash uses its own random salt."""

    first = users.create_user("anna", "geheim123")
    second = users.create_user("ben_k", "geheim123")

    assert (
        users.get_user(first)["password_hash"]
        != users.get_user(second)["password_hash"]
    )


def test_get_user_missing(users):
    """A missing user ID returns nothing."""

    assert users.get_user(999) is None


def test_change_password_replaces_the_password(users):
    """After a change, only the new password works."""

    user_id = users.create_user("anna", "geheim123")

    users.change_password(user_id, "geheim123", "neuespasswort")

    assert users.authenticate("anna", "neuespasswort") is not None
    assert users.authenticate("anna", "geheim123") is None


def test_change_password_stores_a_new_salted_hash(users):
    """The stored hash changes and is still not plain text."""

    user_id = users.create_user("anna", "geheim123")
    before = users.get_user(user_id)["password_hash"]

    users.change_password(user_id, "geheim123", "neuespasswort")
    after = users.get_user(user_id)["password_hash"]

    assert after != before
    assert after.startswith("scrypt$")
    assert "neuespasswort" not in after


def test_change_password_needs_the_current_password(users):
    """A wrong current password changes nothing."""

    user_id = users.create_user("anna", "geheim123")

    with pytest.raises(IncorrectPasswordError):
        users.change_password(user_id, "falsch1234", "neuespasswort")

    assert users.authenticate("anna", "geheim123") is not None


def test_change_password_rejects_a_short_new_password(users):
    """The new password follows the same length rule as a new profile."""

    user_id = users.create_user("anna", "geheim123")

    with pytest.raises(InvalidPasswordError):
        users.change_password(user_id, "geheim123", "kurz")

    assert users.authenticate("anna", "geheim123") is not None


def test_change_password_rejects_the_same_password(users):
    """The new password has to differ from the current one."""

    user_id = users.create_user("anna", "geheim123")

    with pytest.raises(InvalidPasswordError):
        users.change_password(user_id, "geheim123", "geheim123")


def test_change_password_leaves_other_users_alone(users):
    """Changing one password does not touch another user."""

    anna = users.create_user("anna", "geheim123")
    users.create_user("ben_k", "geheim123")

    users.change_password(anna, "geheim123", "neuespasswort")

    assert users.authenticate("ben_k", "geheim123") is not None


def test_change_password_for_missing_user(users):
    """An unknown user ID is reported."""

    with pytest.raises(UserNotFoundError):
        users.change_password(999, "geheim123", "neuespasswort")


def test_delete_user_removes_the_profile(users):
    """A deleted profile cannot be read or used to log in."""

    user_id = users.create_user("anna", "geheim123")

    users.delete_user(user_id, "geheim123")

    assert users.get_user(user_id) is None
    assert users.authenticate("anna", "geheim123") is None


def test_delete_user_needs_the_password(users):
    """A wrong password keeps the profile."""

    user_id = users.create_user("anna", "geheim123")

    with pytest.raises(IncorrectPasswordError):
        users.delete_user(user_id, "falsch1234")

    assert users.get_user(user_id) is not None


def test_delete_user_removes_their_progress(db, users, words):
    """Answers and rounds go with the user; other users keep theirs."""

    anna = users.create_user("anna", "geheim123")
    ben = users.create_user("ben_k", "geheim123")

    for user_id in (anna, ben):
        add_attempt(db, user_id, words["Hund"], True)
        db.execute(
            """
            INSERT INTO practice_rounds (user_id, mode, total, correct, duration_ms)
            VALUES (?, 'regular', 10, 9, 48000)
            """,
            (user_id,),
        )

    users.delete_user(anna, "geheim123")

    for table in ("article_attempts", "practice_rounds"):
        remaining = db.fetch_all(f"SELECT user_id FROM {table}")

        assert [row["user_id"] for row in remaining] == [ben]


def test_delete_user_frees_the_username(users):
    """The username can be registered again after the account is gone."""

    user_id = users.create_user("anna", "geheim123")

    users.delete_user(user_id, "geheim123")

    assert users.create_user("anna", "anderes456")


def test_delete_missing_user(users):
    """An unknown user ID is reported."""

    with pytest.raises(UserNotFoundError):
        users.delete_user(999, "geheim123")