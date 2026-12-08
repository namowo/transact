from typing import List

from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import current_method_manager, get_async_session
from app.core.permissions import assert_manages_methods
from app.models.user import User
from app.crud.epg_interpretation_method import crud_epg_interpretation_method as crud
from app.schemas.epg_interpretation_method import (
    EPGInterpretationMethodRead as ReadSchema,
    EPGInterpretationMethodCreate as CreateSchema,
    EPGInterpretationMethodUpdate as UpdateSchema,
)

router = APIRouter()


@router.get("", response_model=List[ReadSchema])
async def get_all(db: AsyncSession = Depends(get_async_session)):
    return await crud.get_all(db)


@router.get("/{id}", response_model=ReadSchema)
async def get_by_id(id: UUID, db: AsyncSession = Depends(get_async_session)):
    return await crud.get(db, id)


@router.post("", response_model=ReadSchema, status_code=status.HTTP_201_CREATED)
async def create(
    obj_in: CreateSchema,
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(current_method_manager),
):
    await assert_manages_methods(db, user, obj_in.laboratory_id)
    return await crud.create(db, obj_in)


@router.patch("/{id}", response_model=ReadSchema)
async def update(
    id: UUID,
    obj_in: UpdateSchema,
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(current_method_manager),
):
    await assert_manages_methods(db, user, (await crud.get(db, id)).laboratory_id)
    if "laboratory_id" in obj_in.model_fields_set:
        await assert_manages_methods(db, user, obj_in.laboratory_id)
    return await crud.update(db, id, obj_in)


@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete(
    id: UUID,
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(current_method_manager),
):
    await assert_manages_methods(db, user, (await crud.get(db, id)).laboratory_id)
    await crud.delete(db, id)
