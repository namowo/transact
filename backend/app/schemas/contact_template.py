from typing import Optional

from uuid import UUID
from pydantic import BaseModel, ConfigDict, model_validator

from app.schemas.common import SecondsTimedelta


class ContactTemplateSurfaceTemplateIn(BaseModel):
    """One surface on a side of a contact template, in the order given."""

    surface_template_id: UUID
    # Planned for sampling.
    sampled: bool = False


class ContactTemplateSurfaceTemplateRead(ContactTemplateSurfaceTemplateIn):
    model_config = ConfigDict(from_attributes=True)

    surface_template: Optional["SurfaceTemplateRead"] = None


class ContactTemplateBase(BaseModel):
    name: Optional[str] = None
    previous_contact_template_id: Optional[UUID] = None
    duration: Optional[SecondsTimedelta] = None
    pressure_estimate_id: Optional[UUID] = None
    friction_applied_estimate_id: Optional[UUID] = None
    contact_area: Optional[float] = None
    description_of_contact: Optional[str] = None
    activity_category_id: Optional[UUID] = None
    condition_during_contact_id: Optional[UUID] = None


class _SurfaceTemplatesIn(BaseModel):
    """The surfaces of each side. `donor_surface_templates` and
    `recipient_surface_templates` replace a side's whole list; the single
    `*_surface_template_id` fields are shorthand for a one-surface side and
    are ignored when the list is sent as well."""

    donor_surface_templates: Optional[list[ContactTemplateSurfaceTemplateIn]] = None
    recipient_surface_templates: Optional[list[ContactTemplateSurfaceTemplateIn]] = None
    donor_surface_template_id: Optional[UUID] = None
    recipient_surface_template_id: Optional[UUID] = None

    @model_validator(mode="after")
    def _surfaces_unique(self):
        ids = [
            link.surface_template_id
            for links in (self.donor_surface_templates, self.recipient_surface_templates)
            for link in links or []
        ]
        if len(ids) != len(set(ids)):
            raise ValueError("A surface template can only be used once per contact template.")
        return self

    def side_links(self, side: str) -> Optional[list[ContactTemplateSurfaceTemplateIn]]:
        """The side's new surfaces, or None when the request leaves it as is."""
        links = getattr(self, f"{side}_surface_templates")
        if links is not None:
            return links
        single = f"{side}_surface_template_id"
        if single in self.model_fields_set:
            value = getattr(self, single)
            return [ContactTemplateSurfaceTemplateIn(surface_template_id=value)] if value else []
        return None


SURFACE_TEMPLATE_FIELDS = {
    "donor_surface_templates",
    "recipient_surface_templates",
    "donor_surface_template_id",
    "recipient_surface_template_id",
}


class ContactTemplateCreate(ContactTemplateBase, _SurfaceTemplatesIn):
    scenario_ids: list[UUID] = []


class ContactTemplateUpdate(ContactTemplateBase, _SurfaceTemplatesIn):
    scenario_ids: Optional[list[UUID]] = None


class ContactTemplateRead(ContactTemplateBase):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    donor_surface_templates: list[ContactTemplateSurfaceTemplateRead] = []
    recipient_surface_templates: list[ContactTemplateSurfaceTemplateRead] = []
    # The first surface of each side, standing for the side's individual or item.
    donor_surface_template_id: Optional[UUID] = None
    recipient_surface_template_id: Optional[UUID] = None
    donor_surface_template: Optional["SurfaceTemplateRead"] = None
    recipient_surface_template: Optional["SurfaceTemplateRead"] = None
    pressure_estimate: Optional["PressureEstimateRead"] = None
    friction_applied_estimate: Optional["FrictionAppliedEstimateRead"] = None
    activity_category: Optional["ActivityCategoryRead"] = None
    condition_during_contact: Optional["ConditionDuringContactRead"] = None


from app.schemas.surface_template import SurfaceTemplateRead
from app.schemas.pressure_estimate import PressureEstimateRead
from app.schemas.friction_applied_estimate import FrictionAppliedEstimateRead
from app.schemas.activity_category import ActivityCategoryRead
from app.schemas.condition_during_contact import ConditionDuringContactRead

ContactTemplateSurfaceTemplateRead.model_rebuild()
