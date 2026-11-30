from typing import List, Optional, Literal

from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import permissions as P
from app.core.deps import current_data_editor, get_async_session, current_optional_user
from app.core import read_access as R
from app.services.study_publication import published_view, sample_sets_of_study
from app.models.sample_set import SampleSet
from app.models.user import User
from app.models.sample import Sample
from sqlalchemy import or_, select
from app.crud.sample_set import crud_sample_set as crud
from app.schemas.sample_set import (
    SampleSetRead as ReadSchema,
    SampleSetCreate as CreateSchema,
    SampleSetUpdate as UpdateSchema,
)

router = APIRouter()


@router.get("", response_model=List[ReadSchema])
async def get_all(
    study_id: Optional[UUID] = None,
    version: Literal["current", "published"] = "current",
    db: AsyncSession = Depends(get_async_session),
    user: Optional[User] = Depends(current_optional_user),
):
    """With `study_id`, the sets to pick from for the study's samples: those
    its samples are in, and sets no sample is in yet."""
    if version == "published":
        return await published_view(db, user, study_id, "sample_sets")
    if study_id is not None:
        await R.assert_can_read_study(db, user, study_id)
        return await crud.get_all_where(
            db,
            or_(
                SampleSet.id.in_(sample_sets_of_study(study_id)),
                ~SampleSet.id.in_(
                    select(Sample.sample_set_id).where(Sample.sample_set_id.is_not(None))
                ),
            ),
        )
    R.assert_sees_all_studies(user, "sample sets")
    return await crud.get_all(db)


@router.get("/{id}", response_model=ReadSchema)
async def get_by_id(
    id: UUID,
    db: AsyncSession = Depends(get_async_session),
    user: Optional[User] = Depends(current_optional_user),
):
    record = await crud.get(db, id)
    await R.assert_can_read(db, user, await R.studies_of_sample_set(db, id))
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
    await P.assert_can_edit_studies(db, user, set())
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
        db, user, (set((await db.execute(select(Sample.study_id).where(Sample.sample_set_id == id))).scalars())) | (set())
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
    await P.assert_can_edit_studies(db, user, set((await db.execute(select(Sample.study_id).where(Sample.sample_set_id == id))).scalars()))
    await crud.delete(db, id)
