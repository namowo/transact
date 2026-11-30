from datetime import datetime
from typing import ClassVar, List, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, model_validator


class StudyBase(BaseModel):
    laboratory_id: Optional[UUID] = None
    doi: Optional[str] = None
    description: Optional[str] = None
    year: Optional[str] = None
    title: Optional[str] = None
    abstract: Optional[str] = None
    journal: Optional[str] = None
    plan_a_transfer_experiment: Optional[bool] = None
    add_data_to_repository: Optional[bool] = None
    corresponding_author_name: Optional[str] = None
    corresponding_author_email: Optional[str] = None
    corresponding_author_phone: Optional[str] = None


class StudyCreate(StudyBase):
    laboratory_id: UUID
    title: str
    authors: List["AuthorCreate"] = []

    @model_validator(mode="after")
    def _check_purpose_is_exclusive(self):
        if self.plan_a_transfer_experiment and self.add_data_to_repository:
            raise ValueError(
                "A study can either plan a transfer experiment or add data to the "
                "repository, not both."
            )
        return self


class StudyUpdate(StudyBase):
    authors: Optional[List["AuthorCreate"]] = None

    # Can't be emptied: null means "leave as it is".
    REQUIRED_FIELDS: ClassVar[frozenset[str]] = frozenset({"title", "laboratory_id", "authors"})

    def changes(self) -> dict:
        """The fields to change: every field sent, so null empties optional
        fields (DOI, journal, ...)."""
        return {
            key: value
            for key, value in self.model_dump(exclude_unset=True).items()
            if value is not None or key not in self.REQUIRED_FIELDS
        }


class StudyReadNested(StudyBase):
    """Study as embedded in a ScenarioRead, ItemRead or PersistenceRead -
    omits `scenarios` to avoid an infinite Study <-> Scenario cycle, and
    `samples`, which would repeat every sample of the study in each of those."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    created_at: datetime
    laboratory: Optional["LaboratoryRead"] = None
    authors: List["AuthorRead"] = []
    # Read-only: set by passing the quality check (POST /studies/{id}/quality-check)
    # and cleared by unlocking the study again.
    quality_check_passed: Optional[bool] = None
    published: Optional[bool] = None
    quality_checked_by_id: Optional[UUID] = None
    quality_checked_by: Optional["UserRead"] = None
    quality_checked_at: Optional[datetime] = None
    # draft | in_review | changes_requested | passed (app.models.study_review)
    review_status: str = "draft"


class StudyRead(StudyReadNested):
    scenarios: List["ScenarioReadNested"] = []
    samples: List["SampleRead"] = []
    # False when the viewer may see the study's details but not its live
    # data: a new version is being prepared (app.core.read_access). The
    # checked version is then only available through data downloads, and
    # `scenarios` and `samples` are left empty.
    data_visible: bool = True


from app.schemas.author import AuthorCreate, AuthorRead
from app.schemas.laboratory import LaboratoryRead
from app.schemas.user import UserRead
from app.schemas.scenario import ScenarioReadNested
from app.schemas.sample import SampleRead
