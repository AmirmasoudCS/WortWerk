from fastapi import APIRouter, Depends, Query

from src.progress.repository import ProgressRepository
from src.progress.selection import select_questions
from src.vocabulary.repository import VocabularyRepository
from web.api.deps import (
    get_current_user,
    get_progress_repository,
    get_vocabulary_repository,
)
from web.api.schemas import AnswerRequest, AnswerResponse, QuestionOut


router = APIRouter()


@router.get("/questions", response_model=list[QuestionOut])
async def get_questions(
    count: int = Query(default=10, ge=1, le=50),
    levels: str | None = Query(
        default=None,
        description="Comma-separated CEFR levels, e.g. A1,A2",
    ),
    user=Depends(get_current_user),
    vocabulary: VocabularyRepository = Depends(get_vocabulary_repository),
    progress: ProgressRepository = Depends(get_progress_repository),
) -> list[QuestionOut]:
    """Return the next article questions for the logged-in user."""

    level_list = (
        [level for level in levels.split(",") if level.strip()]
        if levels
        else None
    )

    rows = select_questions(
        vocabulary,
        progress,
        user["id"],
        count,
        level_list,
    )

    return [
        QuestionOut(
            word_id=row["id"],
            german=row["german"],
            level=row["level"],
        )
        for row in rows
    ]


@router.post("/answer", response_model=AnswerResponse)
async def submit_answer(
    body: AnswerRequest,
    user=Depends(get_current_user),
    progress: ProgressRepository = Depends(get_progress_repository),
) -> AnswerResponse:
    """Record an answer and return whether it was correct."""

    result = progress.record_attempt(
        user["id"],
        body.word_id,
        body.article,
        body.response_ms,
    )

    return AnswerResponse(**result)