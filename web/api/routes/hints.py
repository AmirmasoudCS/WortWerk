from fastapi import APIRouter, Depends

from src.hints.article_rules import get_rules_overview
from src.vocabulary.repository import VocabularyRepository
from web.api.deps import get_current_user, get_vocabulary_repository


router = APIRouter(dependencies=[Depends(get_current_user)])


@router.get("/rules")
async def get_rules(
    vocabulary: VocabularyRepository = Depends(get_vocabulary_repository),
) -> list[dict]:
    """Return the ending rules behind the hints with matching vocabulary words."""

    return get_rules_overview(vocabulary.list_words())