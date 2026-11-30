"""Who may read a study's data (scenarios, individuals, contacts, samples,
results, ...) through the data endpoints.

A study's details are public once it is published (see
`app.core.permissions.can_view_study`), and so is the checked version of its
data, in downloads (`app.services.data_export.query`). Its *live* data is
public only while that is the checked version: once the laboratory starts a
new version, its changes stay with those working on it until they pass the
quality check. So the live data of a study may be read by

- everyone, while the study is published and its checked version is
  current (review status "passed");
- the members of its laboratory, and admins acting for that laboratory;
- users who may see all studies;
- quality checkers, once the study was submitted.

A record shared by several studies (a scenario linked to other studies, its
contact templates, ...) may be read through any of them. Records tied to no
study at all are catalog entries and may be read by everyone.
"""

from __future__ import annotations

from typing import Iterable, Optional
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import ColumnElement, and_, func, not_, or_, select, union
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from app.core.permission_catalog import Permission
from app.core.permissions import (
    _is_member,
    acts_for_laboratory,
    can_review_study,
    study_ids_of_contact,
    study_ids_of_individual,
    study_ids_of_sample,
    study_ids_of_surface,
)
from app.models.contact import Contact
from app.models.contact_template import ContactTemplate, scenario_contact_template
from app.models.laboratory import Laboratory
from app.models.persistence import Persistence
from app.models.result import Result
from app.models.sample import Sample
from app.models.scenario import Scenario, scenario_persistence, study_scenario
from app.models.study import Study
from app.models.surface import Surface
from app.models.user import User

NOT_FOUND = "Not found."


def is_public_live(study: Study) -> bool:
    """Whether the study's live data is its published, checked version."""
    return bool(study.published and study.quality_check_passed) and study.review_status == "passed"


def can_read_study_data(study: Study, user: Optional[User]) -> bool:
    if is_public_live(study):
        return True
    if user is None:
        return False
    return (
        user.can(Permission.VIEW_ALL_STUDIES)
        or _is_member(user, study.laboratory_id)
        or acts_for_laboratory(user, study.laboratory)
        or can_review_study(study, user)
    )


def sees_all_studies(user: Optional[User]) -> bool:
    return user is not None and user.can(Permission.VIEW_ALL_STUDIES)


def readable_study_ids(user: Optional[User]):
    """SQL counterpart of `can_read_study_data`: the ids of the studies whose
    live data `user` may read."""
    st = aliased(Study)
    public = and_(
        st.published.is_(True), st.quality_check_passed.is_(True), st.review_status == "passed"
    )
    if user is None:
        return select(st.id).where(public)
    if user.can(Permission.VIEW_ALL_STUDIES):
        return select(st.id)
    conditions: list[ColumnElement] = [public]
    if user.laboratory_id is not None:
        conditions.append(st.laboratory_id == user.laboratory_id)
    if user.can(Permission.EDIT_ALL_LABORATORY_DATA):
        conditions.append(
            st.laboratory_id.in_(
                select(Laboratory.id).where(Laboratory.allow_admin_data_entry.is_(True))
            )
        )
    if user.can(Permission.QUALITY_CHECK):
        conditions.append(st.review_status != "draft")
    return select(st.id).where(or_(*conditions))


async def assert_can_read(db: AsyncSession, user: Optional[User], study_ids: Iterable[Optional[UUID]]) -> None:
    """Raise 404 unless the record tied to `study_ids` may be read: it's tied
    to no study, or to at least one whose data `user` may read."""
    ids = {study_id for study_id in study_ids if study_id is not None}
    if not ids or sees_all_studies(user):
        return
    readable = await db.scalar(
        select(func.count())
        .select_from(Study)
        .where(Study.id.in_(ids), Study.id.in_(readable_study_ids(user)))
    )
    if not readable:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=NOT_FOUND)


async def assert_can_read_study(db: AsyncSession, user: Optional[User], study_id: UUID) -> None:
    """For list endpoints filtered by study."""
    study = await db.get(Study, study_id)
    if study is None or not can_read_study_data(study, user):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=NOT_FOUND)


def assert_sees_all_studies(user: Optional[User], what: str) -> None:
    """Unfiltered lists of records that belong to studies are only for users
    who may see every study; everyone else lists them by study or fetches
    them one by one."""
    if not sees_all_studies(user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Listing all {what} is limited to users who can see every study.",
        )


# --- The studies a record belongs to, for reading -------------------------
#
# Broader than the resolvers in app.core.permissions, which decide who may
# *change* a record (its owning study): a record may be read through every
# study it is part of.


def _studies_of_scenarios(scenario_ids) -> list:
    owning = select(Scenario.owning_study_id).where(
        Scenario.id.in_(scenario_ids), Scenario.owning_study_id.is_not(None)
    )
    linked = select(study_scenario.c.study_id).where(study_scenario.c.scenario_id.in_(scenario_ids))
    return [owning, linked]


async def _ids(db: AsyncSession, selects: list) -> set:
    return set((await db.execute(union(*selects))).scalars())


async def studies_of_scenario(db: AsyncSession, scenario_id: UUID) -> set:
    return await _ids(db, _studies_of_scenarios([scenario_id]))


def _scenarios_of_contact_templates(template_ids):
    return select(scenario_contact_template.c.scenario_id).where(
        scenario_contact_template.c.contact_template_id.in_(template_ids)
    )


async def studies_of_contact_template(db: AsyncSession, template_id: UUID) -> set:
    return await _ids(db, _studies_of_scenarios(_scenarios_of_contact_templates([template_id])))


async def studies_of_surface_template(db: AsyncSession, surface_template_id: UUID) -> set:
    templates = select(ContactTemplate.id).where(
        or_(
            ContactTemplate.donor_surface_template_id == surface_template_id,
            ContactTemplate.recipient_surface_template_id == surface_template_id,
        )
    )
    ids = await _ids(db, _studies_of_scenarios(_scenarios_of_contact_templates(templates)))
    surfaces = (
        await db.execute(select(Surface.id).where(Surface.surface_template_id == surface_template_id))
    ).scalars()
    for surface_id in surfaces:
        ids |= await study_ids_of_surface(db, surface_id)
    return ids


async def studies_of_persistence(db: AsyncSession, persistence_id: UUID) -> set:
    scenarios = select(scenario_persistence.c.scenario_id).where(
        scenario_persistence.c.persistence_id == persistence_id
    )
    owning = select(Persistence.owning_study_id).where(
        Persistence.id == persistence_id, Persistence.owning_study_id.is_not(None)
    )
    return await _ids(db, [owning, *_studies_of_scenarios(scenarios)])


async def studies_of_contact(db: AsyncSession, contact_id: UUID) -> set:
    ids = await study_ids_of_contact(db, contact_id)
    template_id = await db.scalar(select(Contact.contact_template_id).where(Contact.id == contact_id))
    if template_id is not None:
        ids |= await studies_of_contact_template(db, template_id)
    return ids


async def studies_of_surface(db: AsyncSession, surface_id: UUID) -> set:
    ids = await study_ids_of_surface(db, surface_id)
    contacts = (
        await db.execute(
            select(Contact.id).where(
                or_(Contact.donor_surface_id == surface_id, Contact.recipient_surface_id == surface_id)
            )
        )
    ).scalars()
    for contact_id in contacts:
        ids |= await studies_of_contact(db, contact_id)
    return ids


async def studies_of_sample(db: AsyncSession, sample_id: UUID) -> set:
    ids = await study_ids_of_sample(db, sample_id)
    surface_id = await db.scalar(select(Sample.surface_id).where(Sample.id == sample_id))
    if surface_id is not None:
        ids |= await study_ids_of_surface(db, surface_id)
    return ids


async def studies_of_result(db: AsyncSession, result_id: UUID) -> set:
    sample_id = await db.scalar(select(Result.sample_id).where(Result.id == result_id))
    return await studies_of_sample(db, sample_id) if sample_id is not None else set()


async def studies_of_individual(db: AsyncSession, individual_id: UUID) -> set:
    return await study_ids_of_individual(db, individual_id)


async def studies_of_condition(db: AsyncSession, condition_id: UUID) -> set:
    ids: set = set()
    for contact_id in (
        await db.execute(select(Contact.id).where(Contact.condition_during_contact_id == condition_id))
    ).scalars():
        ids |= await studies_of_contact(db, contact_id)
    templates = select(ContactTemplate.id).where(
        ContactTemplate.condition_during_contact_id == condition_id
    )
    ids |= await _ids(db, _studies_of_scenarios(_scenarios_of_contact_templates(templates)))
    return ids


async def studies_of_sample_set(db: AsyncSession, sample_set_id: UUID) -> set:
    ids: set = set()
    for sample_id in (
        await db.execute(select(Sample.id).where(Sample.sample_set_id == sample_set_id))
    ).scalars():
        ids |= await studies_of_sample(db, sample_id)
    return ids


# --- Filters for unfiltered lists -------------------------------------------


def readable_individuals(user: Optional[User]) -> ColumnElement:
    from app.models.individual import Individual

    return or_(Individual.study_id.is_(None), Individual.study_id.in_(readable_study_ids(user)))


def readable_samples(user: Optional[User]) -> ColumnElement:
    return or_(Sample.study_id.is_(None), Sample.study_id.in_(readable_study_ids(user)))


def readable_results(user: Optional[User]) -> ColumnElement:
    return or_(
        Result.sample_id.is_(None),
        Result.sample_id.in_(select(Sample.id).where(readable_samples(user))),
    )


def readable_scenarios(user: Optional[User]) -> ColumnElement:
    readable = readable_study_ids(user)
    linked_any = select(study_scenario.c.scenario_id)
    return or_(
        Scenario.owning_study_id.in_(readable),
        Scenario.id.in_(select(study_scenario.c.scenario_id).where(study_scenario.c.study_id.in_(readable))),
        and_(Scenario.owning_study_id.is_(None), not_(Scenario.id.in_(linked_any))),
    )
