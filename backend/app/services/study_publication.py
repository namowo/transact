"""Freezing the checked version of a study for download.

See `app.models.study_publication`. A study's published version is frozen
when it passes its quality check: for every download dataset, each of the
study's rows is stored with the values of all its fields. Public downloads
then read the study from these rows (see `app.services.data_export.query`),
so the laboratory can change its data without the changes going public
before they passed the quality check too.

The study's own details and its laboratory are never frozen. They are
joined live, so corrections to them (minor edits) go public right away.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
from decimal import Decimal
from typing import Any, Optional
from uuid import UUID

from sqlalchemy import Connection, String, cast, delete, exists, insert, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from app.models.laboratory import Laboratory
from app.models.study import Study
from app.models.study_publication import PublishedRow, StudyMinorEdit, StudyPublication
from app.models.user import User
from app.schemas.study import StudyUpdate
from app.services.data_export.fields import DATASETS, Dataset, Field, get_dataset, study_fields

# The dataset whose fields stand in for the live study fields of every row.
STUDIES_DATASET = "studies"

# Fields that always show the study's current details and laboratory,
# frozen or not.
LIVE_FIELD_KEYS: frozenset[str] = frozenset(
    {f.key for f in study_fields(aliased(Study), aliased(Laboratory))} | {"study.abstract"}
)


def frozen_fields(dataset: Dataset) -> list[Field]:
    return [f for f in dataset.fields if f.key not in LIVE_FIELD_KEYS]


def _json_value(value: Any) -> Any:
    if value is None or isinstance(value, (bool, int, float, str)):
        return value
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, timedelta):
        return value.total_seconds()
    if isinstance(value, UUID):
        return str(value)
    return str(value)


def _rows_query(dataset: Dataset, study_id: UUID):
    fields = frozen_fields(dataset)
    stmt = (
        select(
            cast(dataset.row_id, String).label("row_id"),
            *(f.expr.label(f"v{i}") for i, f in enumerate(fields)),
        )
        .select_from(dataset.from_clause(dataset.tables))
        .where(dataset.study_id == study_id)
    )
    return stmt, fields


def _encode(dataset: Dataset, study_id: UUID, fields: list[Field], rows) -> list[dict]:
    return [
        {
            "study_id": study_id,
            "dataset": dataset.key,
            "row_id": row[0],
            "values": {f.key: _json_value(row[i + 1]) for i, f in enumerate(fields)},
        }
        for row in rows
    ]


async def freeze(db: AsyncSession, study_id: UUID, round_number: Optional[int]) -> None:
    """Freeze the study's current data as its published version, replacing
    any earlier one. Committed by the caller."""
    await db.execute(delete(PublishedRow).where(PublishedRow.study_id == study_id))
    for dataset in DATASETS.values():
        stmt, fields = _rows_query(dataset, study_id)
        rows = _encode(dataset, study_id, fields, (await db.execute(stmt)).all())
        if rows:
            await db.execute(insert(PublishedRow), rows)
    views = await build_views(db, study_id)
    publication = await db.get(StudyPublication, study_id)
    if publication is None:
        db.add(StudyPublication(study_id=study_id, round_number=round_number, views=views))
    else:
        publication.round_number = round_number
        publication.frozen_at = datetime.now().astimezone()
        publication.views = views


def freeze_sync(conn: Connection, study_id: UUID, round_number: Optional[int]) -> None:
    """`freeze` on a plain synchronous connection, for migrations."""
    conn.execute(delete(PublishedRow).where(PublishedRow.study_id == study_id))
    for dataset in DATASETS.values():
        stmt, fields = _rows_query(dataset, study_id)
        rows = _encode(dataset, study_id, fields, conn.execute(stmt).all())
        if rows:
            conn.execute(insert(PublishedRow), rows)
    conn.execute(delete(StudyPublication).where(StudyPublication.study_id == study_id))
    conn.execute(insert(StudyPublication).values(study_id=study_id, round_number=round_number))


# --- The published version as the study page shows it -----------------------

VIEW_KEYS = ("scenarios", "contacts", "individuals", "samples", "results", "sample_sets", "items")


def sample_sets_of_study(study_id: UUID):
    """The sample sets the study's samples are in."""
    from app.crud.study_scope import sample_in_study
    from app.models.sample import Sample

    return select(Sample.sample_set_id).where(
        sample_in_study(study_id), Sample.sample_set_id.is_not(None)
    )


def items_of_study(study_id: UUID):
    """The items of the study and of its scenarios."""
    from app.crud.study_scope import scenario_ids_of_study
    from app.models.item import item_scenario, study_item

    return select(item_scenario.c.item_id).where(
        item_scenario.c.scenario_id.in_(scenario_ids_of_study(study_id))
    ).union(select(study_item.c.item_id).where(study_item.c.study_id == study_id))


async def build_views(db: AsyncSession, study_id: UUID) -> dict:
    """What the study page's data endpoints return for the study now, as
    JSON - the same queries and schemas as those endpoints use."""
    from pydantic import TypeAdapter
    from sqlalchemy.orm import selectinload

    from app.crud.contact import crud_contact
    from app.crud.individual import crud_individual
    from app.crud.item import crud_item
    from app.crud.result import crud_result
    from app.crud.sample import crud_sample
    from app.crud.sample_set import crud_sample_set
    from app.crud.scenario import crud_scenario
    from app.crud.study_scope import (
        contact_in_study,
        sample_ids_of_study,
        sample_in_study,
        scenario_ids_of_study,
    )
    from app.models.contact_template import ContactTemplate
    from app.models.item import Item
    from app.models.result import Result
    from app.models.sample_set import SampleSet
    from app.models.scenario import Scenario
    from app.schemas.contact import ContactRead
    from app.schemas.individual import IndividualRead
    from app.schemas.item import ItemRead
    from app.schemas.result import ResultRead
    from app.schemas.sample import SampleRead
    from app.schemas.sample_set import SampleSetRead
    from app.schemas.scenario import ScenarioRead

    def dump(schema, records) -> list:
        return TypeAdapter(list[schema]).dump_python(
            [schema.model_validate(r) for r in records], mode="json"
        )

    scenarios = await crud_scenario.get_all_where(
        db,
        Scenario.id.in_(scenario_ids_of_study(study_id)),
        options=[
            selectinload(Scenario.studies).noload(Study.samples),
            selectinload(Scenario.contact_templates).noload(ContactTemplate.contacts),
        ],
    )
    return {
        "scenarios": dump(ScenarioRead, scenarios),
        "contacts": dump(ContactRead, await crud_contact.get_all_where(db, contact_in_study(study_id))),
        "individuals": dump(IndividualRead, await crud_individual.get_all_for_study(db, study_id)),
        "samples": dump(SampleRead, await crud_sample.get_all_where(db, sample_in_study(study_id))),
        "results": dump(
            ResultRead,
            await crud_result.get_all_where(db, Result.sample_id.in_(sample_ids_of_study(study_id))),
        ),
        "sample_sets": dump(
            SampleSetRead,
            await crud_sample_set.get_all_where(db, SampleSet.id.in_(sample_sets_of_study(study_id))),
        ),
        "items": dump(ItemRead, await crud_item.get_all_where(db, Item.id.in_(items_of_study(study_id)))),
    }


async def ensure_views(db: AsyncSession, study: Study, round_number: Optional[int] = None) -> StudyPublication:
    """The study's publication with its views, freezing or building what's
    missing from the live data - only valid while that is the checked
    version. Committed by the caller."""
    publication = await db.get(StudyPublication, study.id)
    if publication is None:
        await freeze(db, study.id, round_number)
        await db.flush()
        publication = await db.get(StudyPublication, study.id)
    elif publication.views is None:
        publication.views = await build_views(db, study.id)
    return publication


async def published_view(db: AsyncSession, user: Optional[User], study_id: Optional[UUID], key: str) -> list:
    """`key`'s view of the study's published version, for ?version=published."""
    from fastapi import HTTPException, status

    from app.core.permissions import can_view_study

    if study_id is None:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "The published version needs a study_id."
        )
    study = await db.get(Study, study_id)
    if (
        study is None
        or not can_view_study(study, user)
        or not (study.published and study.quality_check_passed)
    ):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No published version of this study.")
    publication = await db.get(StudyPublication, study_id)
    if publication is None or publication.views is None:
        # Published before the study page's views were frozen. While the
        # study is still the checked version, freeze them now.
        if study.review_status != "passed":
            raise HTTPException(status.HTTP_404_NOT_FOUND, "No published version of this study.")
        publication = await ensure_views(db, study)
        await db.commit()
    return publication.views.get(key, [])


async def is_frozen(db: AsyncSession, study_id: UUID) -> bool:
    return bool(
        await db.scalar(select(exists().where(StudyPublication.study_id == study_id)))
    )


def studies_dataset() -> Dataset:
    found = get_dataset(STUDIES_DATASET)
    assert found is not None
    return found


# --- Minor edits ------------------------------------------------------------

# The study details a laboratory may correct on a published study without
# another quality check. Everything else - its data, purpose or laboratory -
# is a major change and needs a new version.
MINOR_FIELDS: dict[str, str] = {
    "title": "Title",
    "authors": "Authors",
    "abstract": "Abstract",
    "description": "Description",
    "journal": "Journal",
    "year": "Year",
    "doi": "DOI",
    "corresponding_author_name": "Corresponding author",
    "corresponding_author_email": "Corresponding author email",
    "corresponding_author_phone": "Corresponding author phone",
}


def _author_names(authors) -> str:
    return ", ".join(
        " ".join(p for p in (a.title, a.first_name, a.last_name) if p) for a in authors
    )


def classify_update(study: Study, obj_in: StudyUpdate) -> tuple[list[dict], list[str]]:
    """The minor changes the update makes (as {key, label, old, new}) and
    the other fields it changes."""
    minor: list[dict] = []
    major: list[str] = []
    for key, new in obj_in.changes().items():
        if key == "authors":
            old_value = _author_names(study.authors)
            new_value = _author_names(obj_in.authors or [])
        else:
            old_value = getattr(study, key)
            new_value = new
        # Unset flags (None) read as False.
        if old_value == new_value or (isinstance(new_value, bool) and bool(old_value) == new_value):
            continue
        if key in MINOR_FIELDS:
            minor.append(
                {
                    "key": key,
                    "label": MINOR_FIELDS[key],
                    "old": _json_value(old_value),
                    "new": _json_value(new_value),
                }
            )
        else:
            major.append(key)
    return minor, major


def log_minor_edit(db: AsyncSession, study: Study, user: User, changes: list[dict]) -> None:
    """Record minor changes to a published study. Committed by the caller."""
    if changes and study.published:
        db.add(StudyMinorEdit(study_id=study.id, edited_by_id=user.id, changes=changes))


__all__ = [
    "MINOR_FIELDS",
    "classify_update",
    "log_minor_edit",
    "LIVE_FIELD_KEYS",
    "VIEW_KEYS",
    "build_views",
    "ensure_views",
    "freeze",
    "published_view",
    "freeze_sync",
    "frozen_fields",
    "is_frozen",
    "studies_dataset",
]
