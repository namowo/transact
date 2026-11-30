"""Reading study data through the data endpoints (app.core.read_access):
unpublished studies stay with their laboratory, and a published study's
new version stays private until it passed the quality check."""

import importlib.util
from pathlib import Path

import pytest
from sqlalchemy import select

from app.models.individual import Individual
from app.models.study import Study
from app.models.study_publication import PublishedRow, StudyPublication
from app.services.study_publication import freeze
from tests.test_study_review import _login, _pass, _url, checker, no_mails, study  # noqa: F401


async def _person(db_session, study) -> Individual:
    return (
        await db_session.execute(select(Individual).where(Individual.study_id == study.id))
    ).scalar_one()


async def test_unpublished_data_stays_with_the_laboratory(client, db_session, study, regular_user):
    person = await _person(db_session, study)
    client.cookies.clear()
    assert (await client.get(f"/api/v1/individuals?study_id={study.id}")).status_code == 404
    assert (await client.get(f"/api/v1/individuals/{person.id}")).status_code == 404
    assert (await client.get("/api/v1/individuals")).json() == []
    assert (await client.get(f"/api/v1/samples?study_id={study.id}")).status_code == 404
    # Unfiltered lists of shared records are for those who see every study.
    assert (await client.get("/api/v1/surfaces")).status_code == 403
    assert (await client.get("/api/v1/contacts")).status_code == 403

    _login(client, regular_user)
    resp = await client.get(f"/api/v1/individuals?study_id={study.id}")
    assert [i["name"] for i in resp.json()] == ["P1"]
    assert (await client.get(f"/api/v1/individuals/{person.id}")).status_code == 200


async def test_a_new_version_stays_private_until_it_passed(
    client, db_session, study, regular_user, checker
):
    await _pass(client, study, regular_user, checker)
    person_id = (await _person(db_session, study)).id

    # Published and current: everyone sees the data.
    client.cookies.clear()
    assert (await client.get(f"/api/v1/individuals/{person_id}")).status_code == 200
    assert (await client.get(f"/api/v1/studies/{study.id}")).json()["data_visible"] is True
    assert (await client.get(f"/api/v1/studies/{study.id}/planning-sheet")).status_code == 200

    await _login(client, regular_user).post(_url(study, "/unlock"))

    # A new version: the details stay public, the live data doesn't.
    client.cookies.clear()
    resp = await client.get(f"/api/v1/studies/{study.id}")
    assert resp.status_code == 200
    assert resp.json()["title"] == "Reviewed study"
    assert resp.json()["data_visible"] is False
    assert resp.json()["samples"] == [] and resp.json()["scenarios"] == []
    assert (await client.get(f"/api/v1/individuals/{person_id}")).status_code == 404
    assert (await client.get(f"/api/v1/individuals?study_id={study.id}")).status_code == 404
    assert (await client.get(f"/api/v1/studies/{study.id}/planning-sheet")).status_code == 404
    listed = {s["id"]: s for s in (await client.get("/api/v1/studies")).json()}
    assert listed[str(study.id)]["data_visible"] is False

    # Its laboratory keeps working on it.
    _login(client, regular_user)
    assert (await client.get(f"/api/v1/individuals/{person_id}")).status_code == 200
    assert (await client.get(f"/api/v1/studies/{study.id}")).json()["data_visible"] is True


async def test_download_study_list_counts_the_published_version(
    client, db_session, study, regular_user, checker
):
    await _pass(client, study, regular_user, checker)
    await _login(client, regular_user).post(_url(study, "/unlock"))
    await db_session.refresh(study)
    db_session.add(Individual(study_id=study.id, name="P2", age=40))
    from app.models.sample import Sample

    db_session.add_all([Sample(study_id=study.id), Sample(study_id=study.id)])
    await db_session.commit()

    client.cookies.clear()
    listed = {s["id"]: s for s in (await client.get("/api/v1/data-models/studies")).json()}
    assert listed[str(study.id)]["sample_count"] == 0
    _login(client, regular_user)
    listed = {s["id"]: s for s in (await client.get("/api/v1/data-models/studies")).json()}
    assert listed[str(study.id)]["sample_count"] == 2


def _migration():
    path = Path(__file__).parents[1] / "alembic/versions/c5e7a9b1d3f5_freeze_published_studies.py"
    spec = importlib.util.spec_from_file_location("freeze_published_studies", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


async def _frozen_values(db_session, study_id) -> list:
    rows = await db_session.execute(
        select(PublishedRow.dataset, PublishedRow.row_id, PublishedRow.values)
        .where(PublishedRow.study_id == study_id)
        .order_by(PublishedRow.dataset, PublishedRow.row_id)
    )
    return [tuple(row) for row in rows]


async def test_migration_freezes_studies_published_before(db_session, laboratory, monkeypatch):
    legacy = Study(
        title="Legacy", laboratory_id=laboratory.id, published=True,
        quality_check_passed=True, review_status="passed",
    )
    draft = Study(title="Draft", laboratory_id=laboratory.id, published=False)
    db_session.add_all([legacy, draft])
    await db_session.commit()
    db_session.add(Individual(study_id=legacy.id, name="L1", age=50))
    await db_session.commit()

    migration = _migration()

    class _Op:
        def __init__(self, conn):
            self.conn = conn

        def get_bind(self):
            return self.conn

    def upgrade(session):
        monkeypatch.setattr(migration, "op", _Op(session.connection()))
        migration.upgrade()

    await db_session.run_sync(upgrade)
    assert await db_session.get(StudyPublication, legacy.id) is not None
    assert await db_session.get(StudyPublication, draft.id) is None
    migrated = await _frozen_values(db_session, legacy.id)
    assert any(values.get("individual.name") == "L1" for _, _, values in migrated)

    # The same as freezing it in the app.
    await freeze(db_session, legacy.id, None)
    await db_session.flush()
    assert await _frozen_values(db_session, legacy.id) == migrated


LISTS = ["scenarios", "contacts", "individuals", "samples", "results", "sample-sets"]


async def test_published_version_shows_the_study_as_it_passed(
    client, db_session, study, regular_user, data_entrant, checker
):
    from app.models.sample import Sample

    db_session.add(Sample(study_id=study.id))
    await db_session.commit()
    await _pass(client, study, regular_user, checker)

    async def lists(**params) -> dict:
        out = {}
        for name in LISTS:
            resp = await client.get(f"/api/v1/{name}", params={"study_id": str(study.id), **params})
            assert resp.status_code == 200, (name, resp.text)
            out[name] = resp.json()
        return out

    client.cookies.clear()
    live = await lists()
    assert await lists(version="published") == live
    assert live["individuals"][0]["name"] == "P1" and len(live["samples"]) == 1

    # A new version changes the data; the published version stays.
    await _login(client, regular_user).post(_url(study, "/unlock"))
    person = (await client.get(f"/api/v1/individuals?study_id={study.id}")).json()[0]
    resp = await _login(client, data_entrant).patch(
        f"/api/v1/individuals/{person['id']}", json={"age": 31}
    )
    assert resp.status_code == 200, resp.text

    client.cookies.clear()
    published = await lists(version="published")
    assert published == live
    assert published["individuals"][0]["age"] == 30
    # The live data is the laboratory's.
    assert (await client.get(f"/api/v1/individuals?study_id={study.id}")).status_code == 404
    _login(client, regular_user)
    assert (await client.get(f"/api/v1/individuals?study_id={study.id}")).json()[0]["age"] == 31
    assert (await lists(version="published"))["individuals"][0]["age"] == 30


async def test_no_published_version_before_passing(client, study, regular_user):
    _login(client, regular_user)
    resp = await client.get("/api/v1/individuals", params={"study_id": str(study.id), "version": "published"})
    assert resp.status_code == 404


async def test_older_published_studies_get_their_page_frozen_on_first_view(
    client, db_session, laboratory
):
    legacy = Study(
        title="Legacy", laboratory_id=laboratory.id, published=True,
        quality_check_passed=True, review_status="passed",
    )
    db_session.add(legacy)
    await db_session.commit()
    db_session.add(Individual(study_id=legacy.id, name="L1", age=50))
    await db_session.commit()

    client.cookies.clear()
    resp = await client.get("/api/v1/individuals", params={"study_id": str(legacy.id), "version": "published"})
    assert resp.status_code == 200, resp.text
    assert [i["name"] for i in resp.json()] == ["L1"]
    publication = await db_session.get(StudyPublication, legacy.id)
    assert publication is not None and publication.views is not None
