import uuid
from typing import Optional
from datetime import timedelta

from sqlalchemy import CheckConstraint, ForeignKey, String
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from sqlalchemy.sql import text

from app.core.db import Base


class ContactSurface(Base):
    """One surface on the donor or recipient side of an actual contact. A
    surface can be shared by several contacts (an item touched by a batch of
    individuals, or chained on from an earlier contact)."""

    __tablename__ = "contact_surface"
    __table_args__ = (
        CheckConstraint("side IN ('donor', 'recipient')", name="ck_contact_surface_side"),
    )

    contact_id: Mapped[uuid.UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("contact.id", ondelete="CASCADE"),
        primary_key=True,
    )
    surface_id: Mapped[uuid.UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("surface.id", ondelete="CASCADE"),
        primary_key=True,
        index=True,
    )
    side: Mapped[str] = mapped_column(String(16))
    position: Mapped[int] = mapped_column(default=0, server_default="0")
    surface: Mapped["Surface"] = relationship(lazy="selectin")


class Contact(Base):
    """An actual, realized instance of a ContactTemplate."""

    __tablename__ = "contact"

    id: Mapped[uuid.UUID] = mapped_column(
        PGUUID(as_uuid=True), primary_key=True, index=True,
        server_default=text("gen_random_uuid()")
    )
    contact_template_id: Mapped[uuid.UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("contact_template.id", ondelete="CASCADE")
    )
    contact_template: Mapped["ContactTemplate"] = relationship(
        lazy="selectin",
        back_populates="contacts",
        foreign_keys=[contact_template_id],
    )
    # The surfaces touched on each side, in the order of the contact template's
    # surfaces. A side is one individual or item.
    surface_links: Mapped[list["ContactSurface"]] = relationship(
        lazy="selectin",
        cascade="all, delete-orphan",
        order_by="(ContactSurface.side, ContactSurface.position)",
    )
    name: Mapped[Optional[str]]
    # Chain link: the actual contact this one directly follows. Null for the
    # first contact of a chain.
    previous_contact_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("contact.id", ondelete="SET NULL"),
    )
    # The following override the corresponding ContactTemplate attribute when set;
    # a null value means the template's value applies.
    duration: Mapped[Optional[timedelta]]
    pressure: Mapped[Optional[float]]
    pressure_estimate_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("pressure_estimate.id", ondelete="SET NULL")
    )
    pressure_estimate: Mapped[Optional["PressureEstimate"]] = relationship(
        lazy="selectin", foreign_keys=[pressure_estimate_id]
    )
    friction_applied: Mapped[Optional[float]]
    friction_applied_estimate_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("friction_applied_estiamte.id", ondelete="SET NULL")
    )
    friction_applied_estimate: Mapped[Optional["FrictionAppliedEstimate"]] = (
        relationship(lazy="selectin", foreign_keys=[friction_applied_estimate_id])
    )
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

    def _side_surfaces(self, side: str) -> list["Surface"]:
        links = sorted(
            (link for link in self.surface_links if link.side == side),
            key=lambda link: link.position,
        )
        return [link.surface for link in links]

    @property
    def donor_surfaces(self) -> list["Surface"]:
        return self._side_surfaces("donor")

    @property
    def recipient_surfaces(self) -> list["Surface"]:
        return self._side_surfaces("recipient")

    # The first surface of a side, standing for the side's individual or item.
    @property
    def donor_surface(self) -> Optional["Surface"]:
        surfaces = self.donor_surfaces
        return surfaces[0] if surfaces else None

    @property
    def donor_surface_id(self) -> Optional[uuid.UUID]:
        surface = self.donor_surface
        return surface.id if surface else None

    @property
    def recipient_surface(self) -> Optional["Surface"]:
        surfaces = self.recipient_surfaces
        return surfaces[0] if surfaces else None

    @property
    def recipient_surface_id(self) -> Optional[uuid.UUID]:
        surface = self.recipient_surface
        return surface.id if surface else None


from app.models.surface import Surface
from app.models.pressure_estimate import PressureEstimate
from app.models.friction_applied_estimate import FrictionAppliedEstimate
from app.models.activity_category import ActivityCategory
from app.models.condition_during_contact import ConditionDuringContact
