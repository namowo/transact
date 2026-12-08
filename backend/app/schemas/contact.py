from typing import Optional

from uuid import UUID
from pydantic import BaseModel, ConfigDict, model_validator

from app.schemas.common import SecondsTimedelta


class ContactBase(BaseModel):
    contact_template_id: Optional[UUID] = None
    name: Optional[str] = None
    previous_contact_id: Optional[UUID] = None
    duration: Optional[SecondsTimedelta] = None
    pressure: Optional[float] = None
    pressure_estimate_id: Optional[UUID] = None
    friction_applied: Optional[float] = None
    friction_applied_estimate_id: Optional[UUID] = None
    contact_area: Optional[float] = None
    description_of_contact: Optional[str] = None
    activity_category_id: Optional[UUID] = None
    condition_during_contact_id: Optional[UUID] = None


class _SurfacesIn(BaseModel):
    """The surfaces of each side, in the order of the contact template's
    surfaces. The lists replace a side's surfaces; the single `*_surface_id`
    fields are shorthand for a one-surface side and are ignored when the list
    is sent as well."""

    donor_surface_ids: Optional[list[UUID]] = None
    recipient_surface_ids: Optional[list[UUID]] = None
    donor_surface_id: Optional[UUID] = None
    recipient_surface_id: Optional[UUID] = None

    @model_validator(mode="after")
    def _surfaces_unique(self):
        ids = [*(self.donor_surface_ids or []), *(self.recipient_surface_ids or [])]
        if len(ids) != len(set(ids)):
            raise ValueError("A surface can only be used once per contact.")
        return self

    def side_surface_ids(self, side: str) -> Optional[list[UUID]]:
        """The side's new surfaces, or None when the request leaves it as is."""
        ids = getattr(self, f"{side}_surface_ids")
        if ids is not None:
            return ids
        single = f"{side}_surface_id"
        if single in self.model_fields_set:
            value = getattr(self, single)
            return [value] if value else []
        return None

    def all_surface_ids(self) -> list[UUID]:
        return [
            surface_id
            for side in ("donor", "recipient")
            for surface_id in self.side_surface_ids(side) or []
        ]


SURFACE_FIELDS = {
    "donor_surface_ids",
    "recipient_surface_ids",
    "donor_surface_id",
    "recipient_surface_id",
}


class ContactCreate(ContactBase, _SurfacesIn):
    contact_template_id: UUID


class ContactUpdate(ContactBase, _SurfacesIn):
    pass


class ContactRead(ContactBase):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    donor_surfaces: list["SurfaceRead"] = []
    recipient_surfaces: list["SurfaceRead"] = []
    # The first surface of each side, standing for the side's individual or item.
    donor_surface_id: Optional[UUID] = None
    recipient_surface_id: Optional[UUID] = None
    donor_surface: Optional["SurfaceRead"] = None
    recipient_surface: Optional["SurfaceRead"] = None
    pressure_estimate: Optional["PressureEstimateRead"] = None
    friction_applied_estimate: Optional["FrictionAppliedEstimateRead"] = None
    activity_category: Optional["ActivityCategoryRead"] = None
    condition_during_contact: Optional["ConditionDuringContactRead"] = None


from app.schemas.surface import SurfaceRead
from app.schemas.pressure_estimate import PressureEstimateRead
from app.schemas.friction_applied_estimate import FrictionAppliedEstimateRead
from app.schemas.activity_category import ActivityCategoryRead
from app.schemas.condition_during_contact import ConditionDuringContactRead
