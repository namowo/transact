from typing import List, Optional

from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import permissions as P
from app.core.deps import current_data_editor, get_async_session, current_optional_user
from app.core import read_access as R
from app.models.user import User
from app.crud.surface_template import crud_surface_template as crud
from app.schemas.surface_template import (
    SurfaceTemplateRead as ReadSchema,
    SurfaceTemplateCreate as CreateSchema,
    SurfaceTemplateUpdate as UpdateSchema,
)

router = APIRouter()


@router.get("", response_model=List[ReadSchema])
async def get_all(
    db: AsyncSession = Depends(get_async_session),
    user: Optional[User] = Depends(current_optional_user),
):
    R.assert_sees_all_studies(user, "surface templates")
    return await crud.get_all(db)


@router.get("/{id}", response_model=ReadSchema)
async def get_by_id(
    id: UUID,
    db: AsyncSession = Depends(get_async_session),
    user: Optional[User] = Depends(current_optional_user),
):
    record = await crud.get(db, id)
    await R.assert_can_read(db, user, await R.studies_of_surface_template(db, id))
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
    # A new surface template isn't used by any contact template yet, and the
    # item it references is a shared catalog entry, so there's nothing to own.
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
        db, user, await P.study_ids_of_surface_template(db, id)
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
    await P.assert_can_edit_studies(db, user, await P.study_ids_of_surface_template(db, id))
    await crud.delete(db, id)
