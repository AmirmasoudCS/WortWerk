from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from config.paths import ROOT
from src.gamification.daily import InvalidDailySettingError
from src.database.database import Database
from src.progress.repository import (
    InvalidRoundError,
    WordNotFoundError,
)
from src.gamification.repository import (
    CosmeticLockedError,
    UnknownCosmeticError,
)
from src.users.rate_limit import TooManyAttemptsError
from src.users.repository import (
    DuplicateUserError,
    IncorrectPasswordError,
    InvalidPasswordError,
    InvalidUsernameError,
    InvalidRecoveryCodeError,
    UserNotFoundError,
)
from src.vocabulary.repository import (
    InvalidArticleError,
    InvalidLevelError,
)
from web.api.security import ensure_secret
from web.api.routes import auth, gamification, hints, practice, stats


FRONTEND_DIST = ROOT / "web" / "frontend" / "dist"

ERROR_STATUS_CODES = {
    DuplicateUserError: 409,
    IncorrectPasswordError: 403,
    TooManyAttemptsError: 429,
    UserNotFoundError: 404,
    InvalidUsernameError: 422,
    InvalidPasswordError: 422,
    InvalidArticleError: 422,
    InvalidLevelError: 422,
    InvalidRoundError: 422,
    InvalidDailySettingError: 422,
    InvalidRecoveryCodeError: 403,
    WordNotFoundError: 404,
    UnknownCosmeticError: 422,
    CosmeticLockedError: 403,
}


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Make sure the database tables exist before serving requests."""

    ensure_secret()

    with Database() as db:
        db.initialize_schema()

    yield


app = FastAPI(title="WortWerk", lifespan=lifespan)


def _register_error_handlers() -> None:
    """Map repository exceptions to JSON error responses."""

    for exception_class, status_code in ERROR_STATUS_CODES.items():

        async def handler(
            request: Request,
            exc: Exception,
            status_code: int = status_code,
        ) -> JSONResponse:
            headers = None
            retry_after = getattr(exc, "retry_after", None)

            if retry_after is not None:
                headers = {"Retry-After": str(retry_after)}

            return JSONResponse(
                status_code=status_code,
                content={"detail": str(exc)},
                headers=headers,
            )

        app.add_exception_handler(exception_class, handler)


_register_error_handlers()

app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(
    gamification.router,
    prefix="/api/gamification",
    tags=["gamification"],
)
app.include_router(hints.router, prefix="/api/hints", tags=["hints"])
app.include_router(practice.router, prefix="/api/practice", tags=["practice"])
app.include_router(stats.router, prefix="/api/stats", tags=["stats"])


@app.get("/api/health")
async def health() -> dict:
    """Report that the API is running."""

    return {"status": "ok"}


# Serve the built frontend (run `npm run build` in web/frontend first).
if FRONTEND_DIST.exists():
    app.mount(
        "/",
        StaticFiles(directory=FRONTEND_DIST, html=True),
        name="frontend",
    )