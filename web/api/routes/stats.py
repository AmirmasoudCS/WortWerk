from fastapi import APIRouter, Depends, Query

from src.progress.repository import ProgressRepository
from web.api.deps import get_current_user, get_progress_repository


router = APIRouter()


@router.get("/summary")
async def get_summary(
    user=Depends(get_current_user),
    progress: ProgressRepository = Depends(get_progress_repository),
) -> dict:
    """Return the logged-in user's overall article progress."""

    return progress.get_summary(user["id"])


@router.get("/activity")
async def get_activity(
    days: int = Query(default=14, ge=1, le=365),
    user=Depends(get_current_user),
    progress: ProgressRepository = Depends(get_progress_repository),
) -> list[dict]:
    """Return the logged-in user's daily activity."""

    return progress.get_recent_activity(user["id"], days)


@router.get("/weak-words")
async def get_weak_words(
    limit: int = Query(default=5, ge=1, le=50),
    user=Depends(get_current_user),
    progress: ProgressRepository = Depends(get_progress_repository),
) -> list[dict]:
    """Return the words the logged-in user most needs to review."""

    return progress.get_weak_words(user["id"], limit)


@router.get("/mixups")
async def get_mixups(
    user=Depends(get_current_user),
    progress: ProgressRepository = Depends(get_progress_repository),
) -> dict:
    """Return which article the logged-in user mixes up with which."""

    return progress.get_mixups(user["id"])


@router.get("/forecast")
async def get_forecast(
    user=Depends(get_current_user),
    progress: ProgressRepository = Depends(get_progress_repository),
) -> dict:
    """Return the logged-in user's reviews due now and in the next days."""

    return progress.get_forecast(user["id"])


@router.get("/words")
async def get_words(
    user=Depends(get_current_user),
    progress: ProgressRepository = Depends(get_progress_repository),
) -> list[dict]:
    """Return every word with the logged-in user's status for it."""

    return progress.get_word_list(user["id"])


@router.get("/words/{word_id}/history")
async def get_word_history(
    word_id: int,
    user=Depends(get_current_user),
    progress: ProgressRepository = Depends(get_progress_repository),
) -> dict:
    """Return the logged-in user's answers to one word and its schedule."""

    return progress.get_word_history(user["id"], word_id)


@router.get("/rounds")
async def get_rounds(
    limit: int = Query(default=10, ge=1, le=100),
    user=Depends(get_current_user),
    progress: ProgressRepository = Depends(get_progress_repository),
) -> dict:
    """Return the logged-in user's round history and best rounds."""

    return progress.get_round_history(user["id"], limit)