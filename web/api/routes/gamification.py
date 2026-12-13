from fastapi import APIRouter, Depends

from src.gamification.repository import GamificationRepository
from web.api.deps import get_current_user, get_gamification_repository


router = APIRouter()


@router.get("/summary")
async def get_summary(
    user=Depends(get_current_user),
    gamification: GamificationRepository = Depends(get_gamification_repository),
) -> dict:
    """Return the logged-in user's points, level and where the points came from."""

    return gamification.get_summary(user["id"])


@router.get("/achievements")
async def get_achievements(
    user=Depends(get_current_user),
    gamification: GamificationRepository = Depends(get_gamification_repository),
) -> dict:
    """Return every achievement with the logged-in user's progress on it."""

    return gamification.get_achievements(user["id"])