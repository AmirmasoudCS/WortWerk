import pytest

from src.users.repository import (
    DuplicateUserError,
    InvalidPasswordError,
    InvalidUsernameError,
)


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