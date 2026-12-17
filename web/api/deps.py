from collections.abc import AsyncIterator

from fastapi import Depends, Header, HTTPException, status

from config.paths import SQLITE_DATABASE
from src.database.database import Database
from src.gamification.daily import DailyRepository
from src.gamification.repository import GamificationRepository
from src.progress.repository import ProgressRepository
from src.users.rate_limit import LoginGuard
from src.users.repository import UserRepository
from src.vocabulary.repository import VocabularyRepository
from web.api.security import verify_token


# One guard for the whole process. Its counters are kept in memory, so they
# reset when the server restarts and are not shared between worker processes.
_login_guard = LoginGuard()


# These dependencies are async on purpose: FastAPI then runs them and the
# endpoints on a single thread, which the sqlite3 connection requires.


async def get_db() -> AsyncIterator[Database]:
    """Open a database connection for one request and close it afterwards."""

    db = Database(SQLITE_DATABASE)
    db.connect()

    try:
        yield db
    finally:
        db.close()


async def get_vocabulary_repository(
    db: Database = Depends(get_db),
) -> VocabularyRepository:
    """Return the vocabulary repository for this request."""

    return VocabularyRepository(db)


async def get_user_repository(
    db: Database = Depends(get_db),
) -> UserRepository:
    """Return the user repository for this request."""

    return UserRepository(db)


async def get_progress_repository(
    db: Database = Depends(get_db),
) -> ProgressRepository:
    """Return the progress repository for this request."""

    return ProgressRepository(db)


async def get_gamification_repository(
    db: Database = Depends(get_db),
) -> GamificationRepository:
    """Return the gamification repository for this request."""

    return GamificationRepository(db)


async def get_daily_repository(
    db: Database = Depends(get_db),
) -> DailyRepository:
    """Return the daily goal repository for this request."""

    return DailyRepository(db)


async def get_login_guard() -> LoginGuard:
    """Return the login guard shared by all requests."""

    return _login_guard


async def get_current_user(
    authorization: str | None = Header(default=None),
    users: UserRepository = Depends(get_user_repository),
):
    """Return the user row for the bearer token, or raise 401."""

    user = None

    if authorization is not None and authorization.startswith("Bearer "):
        user_id = verify_token(authorization[len("Bearer "):])

        if user_id is not None:
            user = users.get_user(user_id)

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Please log in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return user