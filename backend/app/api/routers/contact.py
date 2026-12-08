from typing import List, Optional, Literal

from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import permissions as P
from app.crud.study_scope import contact_in_study
from app.core.deps import current_data_editor, get_async_session, current_optional_user
from app.core import read_access as R
from app.services.study_publication import published_view
from app.models.user import User
from app.crud.contact import crud_contact as crud
from app.schemas.contact import (
    ContactRead as ReadSchema,
    ContactCreate as CreateSchema,
    ContactUpdate as UpdateSchema,
)

router = APIRouter()


async def _studies_of_surfaces(db: AsyncSession, obj_in) -> set:
    """The studies owning any surface the request puts on the contact."""
    ids = set()
    for surface_id in obj_in.all_surface_ids():
        ids |= await P.study_ids_of_surface(db, surface_id)
    return ids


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
        return await published_view(db, user, study_id, "contacts")
    if study_id is not None:
        await R.assert_can_read_study(db, user, study_id)
        return await crud.get_all_where(db, contact_in_study(study_id))
    R.assert_sees_all_studies(user, "contacts")
    return await crud.get_all(db)


@router.get("/{id}", response_model=ReadSchema)
async def get_by_id(
    id: UUID,
    db: AsyncSession = Depends(get_async_session),
    user: Optional[User] = Depends(current_optional_user),
):
    record = await crud.get(db, id)
    await R.assert_can_read(db, user, await R.studies_of_contact(db, id))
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
    await P.assert_can_edit_studies(db, user, await _studies_of_surfaces(db, obj_in))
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
        db, user, (await P.study_ids_of_contact(db, id)) | await _studies_of_surfaces(db, obj_in)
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
    await P.assert_can_edit_studies(db, user, await P.study_ids_of_contact(db, id))
    await crud.delete(db, id)
