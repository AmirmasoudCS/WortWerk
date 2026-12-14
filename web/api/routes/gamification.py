from fastapi import APIRouter, Depends

from src.gamification.repository import GamificationRepository
from web.api.deps import get_current_user, get_gamification_repository
from web.api.schemas import CosmeticsUpdate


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


@router.get("/cosmetics")
async def get_cosmetics(
    user=Depends(get_current_user),
    gamification: GamificationRepository = Depends(get_gamification_repository),
) -> dict:
    """Return the whole collection, what is chosen and what is shown."""

    return gamification.get_cosmetics(user["id"])


@router.put("/cosmetics")
async def set_cosmetics(
    body: CosmeticsUpdate,
    user=Depends(get_current_user),
    gamification: GamificationRepository = Depends(get_gamification_repository),
) -> dict:
    """Choose a title, emblem and/or banner; a null clears the choice."""

    changes = {field: getattr(body, field) for field in body.model_fields_set}

    return gamification.set_cosmetics(user["id"], changes)