from typing import Optional

from uuid import UUID
from pydantic import BaseModel, ConfigDict

from app.schemas.common import SecondsTimedelta


class CEMethodBase(BaseModel):
    name: Optional[str] = None
    laboratory_id: Optional[UUID] = None
    ce_device_id: Optional[UUID] = None
    pcr_method_id: Optional[UUID] = None
    application_type: Optional[str] = None
    capillary_length: Optional[int] = None
    polymer_id: Optional[UUID] = None
    dye_set_id: Optional[UUID] = None
    oven_temperature: Optional[float] = None
    run_voltage: Optional[float] = None
    pre_run_voltage: Optional[float] = None
    injection_voltage: Optional[float] = None
    run_time: Optional[SecondsTimedelta] = None
    pre_run_time: Optional[SecondsTimedelta] = None
    injection_time: Optional[SecondsTimedelta] = None
    type_of_formamide_id: Optional[UUID] = None
    volume_formamide: Optional[float] = None
    size_standard_id: Optional[UUID] = None
    volume_size_standard: Optional[float] = None
    input_volume_pcr_product: Optional[float] = None
    final_volume: Optional[float] = None


class CEMethodCreate(CEMethodBase):
    pass


class CEMethodUpdate(CEMethodBase):
    pass


class CEMethodRead(CEMethodBase):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    laboratory: Optional["LaboratoryRead"] = None
    ce_device: Optional["CEDeviceRead"] = None
    pcr_method: Optional["PCRMethodRead"] = None
    polymer: Optional["PolymerRead"] = None
    dye_set: Optional["DyeSetRead"] = None
    type_of_formamide: Optional["TypeOfFormamideRead"] = None
    size_standard: Optional["SizeStandardRead"] = None


from app.schemas.laboratory import LaboratoryRead
from app.schemas.ce_device import CEDeviceRead
from app.schemas.pcr_method import PCRMethodRead
from app.schemas.polymer import PolymerRead
from app.schemas.dye_set import DyeSetRead
from app.schemas.type_of_formamide import TypeOfFormamideRead
from app.schemas.size_standard import SizeStandardRead
