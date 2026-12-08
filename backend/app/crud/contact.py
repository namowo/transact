from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.crud.base import CRUDBase
from app.crud.exceptions import DatabaseCommitError
from app.models.contact import Contact, ContactSurface
from app.models.contact_template import SURFACE_SIDES
from app.schemas.contact import SURFACE_FIELDS, ContactCreate, ContactUpdate


def _set_surface_links(contact: Contact, obj_in: ContactCreate | ContactUpdate) -> bool:
    """Applies the sent sides' surfaces, updating links that stay in place
    (see the contact template CRUD for why)."""
    new_by_side = {side: obj_in.side_surface_ids(side) for side in SURFACE_SIDES}
    if all(ids is None for ids in new_by_side.values()):
        return False

    existing = {link.surface_id: link for link in contact.surface_links}
    kept: list[ContactSurface] = []
    for side in SURFACE_SIDES:
        ids = new_by_side[side]
        if ids is None:
            kept += [link for link in existing.values() if link.side == side]
            continue
        for position, surface_id in enumerate(ids):
            link = existing.get(surface_id) or ContactSurface(surface_id=surface_id)
            link.side = side
            link.position = position
            kept.append(link)
    contact.surface_links = kept
    return True


class CRUDContact(CRUDBase[Contact, ContactCreate, ContactUpdate]):
    def __init__(self):
        super().__init__(Contact)

    async def _ensure_previous_unused(
        self, db: AsyncSession, previous_id: UUID | None, own_id: UUID | None = None
    ):
        """A contact can be followed by at most one other contact."""
        if previous_id is None:
            return
        stmt = select(Contact.id).where(Contact.previous_contact_id == previous_id)
        if own_id is not None:
            stmt = stmt.where(Contact.id != own_id)
        if (await db.execute(stmt)).first() is not None:
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                "This contact is already followed by another contact.",
            )

    async def _save_links(self, db: AsyncSession, contact: Contact, obj_in) -> Contact:
        if _set_surface_links(contact, obj_in):
            try:
                await db.commit()
                await db.refresh(contact)
            except SQLAlchemyError as e:
                await db.rollback()
                raise DatabaseCommitError(message=str(e))
        return contact

    async def create(self, db, obj_in, **kwargs):
        await self._ensure_previous_unused(db, obj_in.previous_contact_id)
        plain = obj_in.model_copy(update={field: None for field in SURFACE_FIELDS})
        contact = await super().create(db, plain, **kwargs)
        return await self._save_links(db, contact, obj_in)

    async def update(self, db, id, obj_in, **kwargs):
        if "previous_contact_id" in obj_in.model_fields_set:
            await self._ensure_previous_unused(db, obj_in.previous_contact_id, id)
        # Explicit nulls must be stored so that chain links and names can be cleared.
        kwargs.setdefault("exclude_none", False)
        # The surface fields are not columns; they're applied as links.
        exclude = {**kwargs.pop("exclude", {}), **{field: True for field in SURFACE_FIELDS}}
        contact = await super().update(db, id, obj_in, exclude=exclude, **kwargs)
        return await self._save_links(db, contact, obj_in)


crud_contact = CRUDContact()
