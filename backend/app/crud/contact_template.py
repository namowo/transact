from uuid import UUID

from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.crud.base import CRUDBase
from app.crud.exceptions import DatabaseCommitError
from app.models.contact_template import (
    SURFACE_SIDES,
    ContactTemplate,
    ContactTemplateSurfaceTemplate,
)
from app.models.scenario import Scenario
from app.schemas.contact_template import (
    SURFACE_TEMPLATE_FIELDS,
    ContactTemplateCreate,
    ContactTemplateUpdate,
)

ASSOCIATION_FIELDS = {"scenario_ids": (Scenario, "scenarios")}


def _set_surface_template_links(
    template: ContactTemplate, obj_in: ContactTemplateCreate | ContactTemplateUpdate
) -> bool:
    """Applies the sent sides' surfaces. Links that stay are updated in place
    rather than replaced: the unit of work inserts before it deletes, so
    re-adding the same (template, surface template) pair would collide."""
    new_by_side = {side: obj_in.side_links(side) for side in SURFACE_SIDES}
    if all(links is None for links in new_by_side.values()):
        return False

    existing = {link.surface_template_id: link for link in template.surface_template_links}
    kept: list[ContactTemplateSurfaceTemplate] = []
    for side in SURFACE_SIDES:
        links = new_by_side[side]
        if links is None:
            kept += [link for link in existing.values() if link.side == side]
            continue
        for position, link_in in enumerate(links):
            link = existing.get(link_in.surface_template_id)
            if link is None:
                link = ContactTemplateSurfaceTemplate(surface_template_id=link_in.surface_template_id)
            link.side = side
            link.position = position
            link.sampled = link_in.sampled
            kept.append(link)
    template.surface_template_links = kept
    return True


class CRUDContactTemplate(
    CRUDBase[ContactTemplate, ContactTemplateCreate, ContactTemplateUpdate]
):
    def __init__(self):
        super().__init__(ContactTemplate)

    async def _save_links(self, db: AsyncSession, template: ContactTemplate, obj_in) -> ContactTemplate:
        if _set_surface_template_links(template, obj_in):
            try:
                await db.commit()
                await db.refresh(template)
            except SQLAlchemyError as e:
                await db.rollback()
                raise DatabaseCommitError(message=str(e))
        return template

    async def create(
        self, db: AsyncSession, obj_in: ContactTemplateCreate
    ) -> ContactTemplate:
        template = await self.create_with_associations(
            db,
            obj_in.model_copy(update={field: None for field in SURFACE_TEMPLATE_FIELDS}),
            association_fields=ASSOCIATION_FIELDS,
        )
        return await self._save_links(db, template, obj_in)

    async def update(
        self, db: AsyncSession, id: UUID, obj_in: ContactTemplateUpdate
    ) -> ContactTemplate:
        # The surface fields are not columns: dropped from the plain update
        # (unset fields are skipped) and applied as links afterwards.
        plain = ContactTemplateUpdate.model_validate(
            obj_in.model_dump(exclude=SURFACE_TEMPLATE_FIELDS, exclude_unset=True)
        )
        template = await self.update_with_associations(
            db, id, plain, association_fields=ASSOCIATION_FIELDS, exclude_none=False
        )
        return await self._save_links(db, template, obj_in)


crud_contact_template = CRUDContactTemplate()
