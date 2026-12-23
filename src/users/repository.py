import hashlib
import hmac
import os
import re
import secrets

from src.database.database import Database


USERNAME_PATTERN = re.compile(r"^[A-Za-z0-9_]{3,20}$")
MIN_PASSWORD_LENGTH = 8
RECOVERY_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
RECOVERY_LENGTH = 16


class DuplicateUserError(Exception):
    """Raised when a username is already taken."""


class InvalidUsernameError(Exception):
    """Raised when a username does not meet the format rules."""


class InvalidPasswordError(Exception):
    """Raised when a password does not meet the length rules."""


class IncorrectPasswordError(Exception):
    """Raised when the current password given for a change is wrong."""


class InvalidRecoveryCodeError(Exception):
    """Raised when the username or the recovery code is wrong."""


class UserNotFoundError(Exception):
    """Raised when a user ID does not exist."""


class UserRepository:
    """Handles user profile database operations."""

    def __init__(self, db: Database):
        self.db = db

    def create_user(
        self,
        username: str,
        password: str,
        display_name: str | None = None,
    ) -> int:
        """Create a new user profile and return its ID."""

        username = username.strip()
        display_name = (display_name or "").strip() or username

        self._validate_username(username)
        self._validate_password(password)

        if self.get_by_username(username) is not None:
            raise DuplicateUserError(
                f"The username '{username}' is already taken."
            )

        row = self.db.fetch_one(
            """
            INSERT INTO users (
                username,
                display_name,
                password_hash
            )
            VALUES (?, ?, ?)
            RETURNING id
            """,
            (
                username,
                display_name,
                self._hash_password(password),
            ),
        )

        return row["id"]

    def authenticate(
        self,
        username: str,
        password: str,
    ):
        """Return the user row if the credentials match, otherwise None."""

        user = self.get_by_username(username.strip())

        if user is None:
            return None

        if not self._verify_password(
            password,
            user["password_hash"],
        ):
            return None

        return user

    def change_password(
        self,
        user_id: int,
        current_password: str,
        new_password: str,
    ) -> None:
        """Replace a user's password after checking the current one."""

        user = self._require_user(user_id)

        self._check_current_password(user, current_password)
        self._validate_password(new_password)

        if new_password == current_password:
            raise InvalidPasswordError(
                "The new password must be different from the current one."
            )

        self.db.execute(
            "UPDATE users SET password_hash = ? WHERE id = ?",
            (
                self._hash_password(new_password),
                user_id,
            ),
        )

    def set_password(self, user_id: int, new_password: str) -> None:
        """Replace a user's password without the current one (after a reset link)."""

        self._require_user(user_id)
        self._validate_password(new_password)

        self.db.execute(
            "UPDATE users SET password_hash = ? WHERE id = ?",
            (self._hash_password(new_password), user_id),
        )

    @classmethod
    def check_password_rules(cls, password: str) -> None:
        """Raise InvalidPasswordError if the password is not allowed."""

        cls._validate_password(password)

    def create_recovery_code(self, user_id: int) -> str:
        """Create a new recovery code, replacing any old one, and return it.

        Only a hash is stored, so the code can be shown just once.
        """

        self._require_user(user_id)

        raw = "".join(secrets.choice(RECOVERY_ALPHABET) for _ in range(RECOVERY_LENGTH))

        self.db.execute(
            """
            INSERT INTO user_recovery (user_id, code_hash)
            VALUES (?, ?)
            ON CONFLICT (user_id) DO UPDATE SET
                code_hash = excluded.code_hash,
                created_at = to_char(timezone('utc', clock_timestamp()), 'YYYY-MM-DD HH24:MI:SS')
            """,
            (user_id, self._hash_password(raw)),
        )

        return "-".join(raw[index:index + 4] for index in range(0, RECOVERY_LENGTH, 4))

    def has_recovery_code(self, user_id: int) -> bool:
        """Check whether the user has a recovery code."""

        return self.db.fetch_one(
            "SELECT 1 AS found FROM user_recovery WHERE user_id = ?",
            (user_id,),
        ) is not None

    def reset_with_code(self, username: str, code: str, new_password: str) -> str:
        """Set a new password with a recovery code and return the next code.

        The same error is raised for an unknown user, a user without a
        code and a wrong code.
        """

        normalized = re.sub(r"[\s-]", "", code).upper()
        user = self.get_by_username(username)
        row = None

        if user is not None:
            row = self.db.fetch_one(
                "SELECT code_hash FROM user_recovery WHERE user_id = ?",
                (user["id"],),
            )

        if row is None:
            self._hash_password(normalized)  # same work as a real check
            raise InvalidRecoveryCodeError("The username or recovery code is not correct.")

        if not self._verify_password(normalized, row["code_hash"]):
            raise InvalidRecoveryCodeError("The username or recovery code is not correct.")

        self.set_password(user["id"], new_password)

        return self.create_recovery_code(user["id"])

    def delete_user(self, user_id: int, password: str) -> None:
        """Delete a user and all their progress after checking the password."""

        user = self._require_user(user_id)

        self._check_current_password(user, password)

        # Attempts and rounds go with the user (ON DELETE CASCADE).
        self.db.execute(
            "DELETE FROM users WHERE id = ?",
            (user_id,),
        )

    def get_by_username(self, username: str):
        """Return a user by username (case-insensitive)."""

        return self.db.fetch_one(
            "SELECT * FROM users WHERE lower(username) = lower(?)",
            (username,),
        )

    def get_user(self, user_id: int):
        """Return a user by ID."""

        return self.db.fetch_one(
            "SELECT * FROM users WHERE id = ?",
            (user_id,),
        )

    def _require_user(self, user_id: int):
        """Return a user by ID, or raise if there is none."""

        user = self.get_user(user_id)

        if user is None:
            raise UserNotFoundError(f"There is no user with ID {user_id}.")

        return user

    def _check_current_password(self, user, password: str) -> None:
        """Raise if the password does not match the user's stored one."""

        if not self._verify_password(password, user["password_hash"]):
            raise IncorrectPasswordError("The current password is incorrect.")

    @staticmethod
    def _validate_username(username: str) -> None:
        """Validate a username."""

        if not USERNAME_PATTERN.match(username):
            raise InvalidUsernameError(
                "Username must be 3-20 characters: "
                "letters, digits or underscores."
            )

    @staticmethod
    def _validate_password(password: str) -> None:
        """Validate a password."""

        if len(password) < MIN_PASSWORD_LENGTH:
            raise InvalidPasswordError(
                f"Password must be at least "
                f"{MIN_PASSWORD_LENGTH} characters."
            )

    @staticmethod
    def _hash_password(password: str) -> str:
        """Hash a password with scrypt and a random salt."""

        salt = os.urandom(16)

        digest = hashlib.scrypt(
            password.encode("utf-8"),
            salt=salt,
            n=2**14,
            r=8,
            p=1,
        )

        return f"scrypt${salt.hex()}${digest.hex()}"

    @staticmethod
    def _verify_password(
        password: str,
        stored_hash: str,
    ) -> bool:
        """Check a password against a stored scrypt hash."""

        try:
            _, salt_hex, digest_hex = stored_hash.split("$")
        except ValueError:
            return False

        digest = hashlib.scrypt(
            password.encode("utf-8"),
            salt=bytes.fromhex(salt_hex),
            n=2**14,
            r=8,
            p=1,
        )

        return hmac.compare_digest(
            digest.hex(),
            digest_hex,
        )