from typing import List, Optional, Literal

from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import permissions as P
from app.crud.study_scope import sample_ids_of_study
from app.models.result import Result
from app.core.deps import current_data_editor, get_async_session, current_optional_user
from app.core import read_access as R
from app.services.study_publication import published_view
from app.models.user import User
from app.crud.result import crud_result as crud
from app.schemas.result import (
    ResultRead as ReadSchema,
    ResultCreate as CreateSchema,
    ResultUpdate as UpdateSchema,
)

router = APIRouter()


@router.get("", response_model=List[ReadSchema])
async def get_all(
    study_id: Optional[UUID] = None,
    version: Literal["current", "published"] = "current",
    db: AsyncSession = Depends(get_async_session),
    user: Optional[User] = Depends(current_optional_user),
):
    """The records of `study_id` (or every readable one); with
    version=published, as in the study's published version."""
    if version == "published":
        return await published_view(db, user, study_id, "results")
    if study_id is not None:
        await R.assert_can_read_study(db, user, study_id)
        return await crud.get_all_where(db, Result.sample_id.in_(sample_ids_of_study(study_id)))
    return await crud.get_all_where(db, R.readable_results(user))


@router.get("/{id}", response_model=ReadSchema)
async def get_by_id(
    id: UUID,
    db: AsyncSession = Depends(get_async_session),
    user: Optional[User] = Depends(current_optional_user),
):
    record = await crud.get(db, id)
    await R.assert_can_read(db, user, await R.studies_of_result(db, id))
    return record


@router.post(
    "",
    response_model=ReadSchema,
    status_code=status.HTTP_201_CREATED,
)
async def create(
    obj_in: CreateSchema,
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(current_data_editor),
):
    await P.assert_can_edit_studies(db, user, await P.study_ids_of_sample(db, obj_in.sample_id))
    return await crud.create(db, obj_in)


@router.patch(
    "/{id}",
    response_model=ReadSchema,
)
async def update(
    id: UUID,
    obj_in: UpdateSchema,
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(current_data_editor),
):
    await P.assert_can_edit_studies(
        db, user, (await P.study_ids_of_result(db, id)) | (await P.study_ids_of_sample(db, obj_in.sample_id))
    )
    return await crud.update(db, id, obj_in)


@router.delete(
    "/{id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete(
    id: UUID,
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(current_data_editor),
):
    await P.assert_can_edit_studies(db, user, await P.study_ids_of_result(db, id))
    await crud.delete(db, id)
