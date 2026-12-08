import uuid
from typing import Optional
from datetime import timedelta
from sqlalchemy import ForeignKey
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from sqlalchemy.sql import text

from app.core.db import Base


class CEMethod(Base):
    __tablename__ = "ce_method"

    id: Mapped[uuid.UUID] = mapped_column(
        PGUUID(as_uuid=True), primary_key=True, index=True,
        server_default=text("gen_random_uuid()")
    )
    # Optional name to tell several CE methods on the same device apart
    # (e.g. one per PCR kit) when picking one for a genotyping result.
    name: Mapped[Optional[str]]
    laboratory_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("laboratory.id", ondelete="SET NULL")
    )
    laboratory: Mapped[Optional["Laboratory"]] = relationship(
        lazy="selectin", foreign_keys=[laboratory_id]
    )
    ce_device_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("ce_device.id", ondelete="SET NULL")
    )
    ce_device: Mapped[Optional["CEDevice"]] = relationship(
        lazy="selectin", foreign_keys=[ce_device_id]
    )
    # Each PCR method has its own CE method(s), since the right capillary
    # electrophoresis setup (e.g. dye set) depends on which PCR kit was run.
    pcr_method_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("pcr_method.id", ondelete="SET NULL")
    )
    pcr_method: Mapped[Optional["PCRMethod"]] = relationship(
        lazy="selectin", foreign_keys=[pcr_method_id]
    )
    application_type: Mapped[Optional[str]]
    capillary_length: Mapped[Optional[int]]
    polymer_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("polymer.id", ondelete="SET NULL")
    )
    polymer: Mapped[Optional["Polymer"]] = relationship(
        lazy="selectin", foreign_keys=[polymer_id]
    )
    dye_set_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("dye_set.id", ondelete="SET NULL")
    )
    dye_set: Mapped[Optional["DyeSet"]] = relationship(
        lazy="selectin", foreign_keys=[dye_set_id]
    )
    oven_temperature: Mapped[Optional[float]]
    run_voltage: Mapped[Optional[float]]
    pre_run_voltage: Mapped[Optional[float]]
    injection_voltage: Mapped[Optional[float]]
    # TODO runtime klingt nach Laufzeit also Zeitangabe
    run_time: Mapped[Optional[timedelta]]
    pre_run_time: Mapped[Optional[timedelta]]
    injection_time: Mapped[Optional[timedelta]]
    type_of_formamide_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("type_of_formamide.id", ondelete="SET NULL")
    )
    type_of_formamide: Mapped[Optional["TypeOfFormamide"]] = relationship(
        lazy="selectin", foreign_keys=[type_of_formamide_id]
    )
    volume_formamide: Mapped[Optional[float]]
    size_standard_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("size_standard.id", ondelete="SET NULL")
    )
    size_standard: Mapped[Optional["SizeStandard"]] = relationship(
        lazy="selectin", foreign_keys=[size_standard_id]
    )
    volume_size_standard: Mapped[Optional[float]]
    input_volume_pcr_product: Mapped[Optional[float]]
    final_volume: Mapped[Optional[float]]


from app.models.laboratory import Laboratory
from app.models.ce_device import CEDevice
from app.models.pcr_method import PCRMethod
from app.models.polymer import Polymer
from app.models.dye_set import DyeSet
from app.models.type_of_formamide import TypeOfFormamide
from app.models.size_standard import SizeStandard
