from typing import List, Optional

from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import (
    current_catalog_deleter,
    current_catalog_editor,
    current_optional_user,
    get_async_session,
)
from app.core import read_access as R
from app.models.user import User
from app.crud.condition_during_contact import crud_condition_during_contact as crud
from app.schemas.condition_during_contact import (
    ConditionDuringContactRead as ReadSchema,
    ConditionDuringContactCreate as CreateSchema,
    ConditionDuringContactUpdate as UpdateSchema,
)

router = APIRouter()


@router.get("", response_model=List[ReadSchema])
async def get_all(
    db: AsyncSession = Depends(get_async_session),
    user: Optional[User] = Depends(current_optional_user),
):
    R.assert_sees_all_studies(user, "conditions during contact")
    return await crud.get_all(db)


@router.get("/{id}", response_model=ReadSchema)
async def get_by_id(
    id: UUID,
    db: AsyncSession = Depends(get_async_session),
    user: Optional[User] = Depends(current_optional_user),
):
    record = await crud.get(db, id)
    await R.assert_can_read(db, user, await R.studies_of_condition(db, id))
    return record


@router.post(
    "",
    response_model=ReadSchema,
    dependencies=[Depends(current_catalog_editor)],
    status_code=status.HTTP_201_CREATED,
)
async def create(obj_in: CreateSchema, db: AsyncSession = Depends(get_async_session)):
    return await crud.create(db, obj_in)


@router.patch(
    "/{id}",
    response_model=ReadSchema,
    dependencies=[Depends(current_catalog_editor)],
)
async def update(
    id: UUID, obj_in: UpdateSchema, db: AsyncSession = Depends(get_async_session)
):
    return await crud.update(db, id, obj_in)


@router.delete(
    "/{id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(current_catalog_deleter)],
)
async def delete(id: UUID, db: AsyncSession = Depends(get_async_session)):
    await crud.delete(db, id)
