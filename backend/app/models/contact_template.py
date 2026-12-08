import uuid
from typing import Optional
from datetime import timedelta

from sqlalchemy import CheckConstraint, Column, ForeignKey, String, Table
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from sqlalchemy.sql import text

from app.core.db import Base

scenario_contact_template = Table(
    "scenario_contact_template",
    Base.metadata,
    Column(
        "scenario_id", ForeignKey("scenario.id", ondelete="CASCADE"), primary_key=True
    ),
    Column(
        "contact_template_id",
        ForeignKey("contact_template.id", ondelete="CASCADE"),
        primary_key=True,
    ),
)


SURFACE_SIDES = ("donor", "recipient")


class ContactTemplateSurfaceTemplate(Base):
    """One surface template on the donor or recipient side of a contact template."""

    __tablename__ = "contact_template_surface_template"
    __table_args__ = (
        CheckConstraint("side IN ('donor', 'recipient')", name="ck_contact_template_surface_side"),
    )

    contact_template_id: Mapped[uuid.UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("contact_template.id", ondelete="CASCADE"),
        primary_key=True,
    )
    surface_template_id: Mapped[uuid.UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("surface_template.id", ondelete="CASCADE"),
        primary_key=True,
    )
    side: Mapped[str] = mapped_column(String(16))
    position: Mapped[int] = mapped_column(default=0, server_default="0")
    # Planned for sampling: marks which surfaces samples will be taken from,
    # so recording samples can preselect them.
    sampled: Mapped[bool] = mapped_column(default=False, server_default="false")
    surface_template: Mapped["SurfaceTemplate"] = relationship(lazy="selectin")


class ContactTemplate(Base):
    """Plannable, scenario-level definition of a contact between a donor and recipient surface."""

    __tablename__ = "contact_template"

    id: Mapped[uuid.UUID] = mapped_column(
        PGUUID(as_uuid=True), primary_key=True, index=True,
        server_default=text("gen_random_uuid()")
    )
    name: Mapped[Optional[str]]
    # Chain link: the contact template this one directly follows within its
    # scenario (A -> B -> C). Null for the first template of a chain.
    previous_contact_template_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("contact_template.id", ondelete="SET NULL"),
    )
    scenarios: Mapped[list["Scenario"]] = relationship(
        lazy="selectin",
        secondary=scenario_contact_template,
        back_populates="contact_templates",
    )
    # The surfaces touched on each side, in order. A side is one individual or
    # item; several entries mean the contact touches several of its surfaces
    # (e.g. palm and fingers). Each entry also records whether that surface is
    # planned to be sampled.
    surface_template_links: Mapped[list["ContactTemplateSurfaceTemplate"]] = relationship(
        lazy="selectin",
        cascade="all, delete-orphan",
        order_by="(ContactTemplateSurfaceTemplate.side, ContactTemplateSurfaceTemplate.position)",
    )
    duration: Mapped[Optional[timedelta]]
    pressure_estimate_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("pressure_estimate.id", ondelete="SET NULL")
    )
    pressure_estimate: Mapped[Optional["PressureEstimate"]] = relationship(
        lazy="selectin", foreign_keys=[pressure_estimate_id]
    )
    friction_applied_estimate_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("friction_applied_estiamte.id", ondelete="SET NULL")
    )
    friction_applied_estimate: Mapped[Optional["FrictionAppliedEstimate"]] = (
        relationship(lazy="selectin", foreign_keys=[friction_applied_estimate_id])
    )
    # TODO What is contact area?
    contact_area: Mapped[Optional[float]]
    description_of_contact: Mapped[Optional[str]]
    activity_category_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("activity_category.id", ondelete="SET NULL")
    )
    activity_category: Mapped[Optional["ActivityCategory"]] = relationship(
        lazy="selectin", foreign_keys=[activity_category_id]
    )
    condition_during_contact_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("condition_during_contact.id", ondelete="SET NULL")
    )
    condition_during_contact: Mapped[Optional["ConditionDuringContact"]] = relationship(
        lazy="selectin", foreign_keys=[condition_during_contact_id]
    )
    contacts: Mapped[list["Contact"]] = relationship(
        lazy="selectin",
        back_populates="contact_template",
        cascade="all, delete-orphan",
        foreign_keys="Contact.contact_template_id",
    )

    def _side_links(self, side: str) -> list["ContactTemplateSurfaceTemplate"]:
        return sorted(
            (link for link in self.surface_template_links if link.side == side),
            key=lambda link: link.position,
        )

    @property
    def donor_surface_templates(self) -> list["ContactTemplateSurfaceTemplate"]:
        return self._side_links("donor")

    @property
    def recipient_surface_templates(self) -> list["ContactTemplateSurfaceTemplate"]:
        return self._side_links("recipient")

    # The first surface of a side. All surfaces of a side belong to the same
    # individual or item, so this stands for the side's object wherever only
    # that matters (labels, which item, which individual).
    @property
    def donor_surface_template(self) -> Optional["SurfaceTemplate"]:
        links = self.donor_surface_templates
        return links[0].surface_template if links else None

    @property
    def donor_surface_template_id(self) -> Optional[uuid.UUID]:
        links = self.donor_surface_templates
        return links[0].surface_template_id if links else None

    @property
    def recipient_surface_template(self) -> Optional["SurfaceTemplate"]:
        links = self.recipient_surface_templates
        return links[0].surface_template if links else None

    @property
    def recipient_surface_template_id(self) -> Optional[uuid.UUID]:
        links = self.recipient_surface_templates
        return links[0].surface_template_id if links else None


from app.models.surface_template import SurfaceTemplate
from app.models.pressure_estimate import PressureEstimate
from app.models.friction_applied_estimate import FrictionAppliedEstimate
from app.models.activity_category import ActivityCategory
from app.models.condition_during_contact import ConditionDuringContact
from app.models.contact import Contact
