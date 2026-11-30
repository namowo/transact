"""Saving a record with a field set to null empties that field (app.crud.base
CRUDBase.apply_changes) - unless the field can't be empty or isn't a
column, where null leaves it as it is."""

import pytest_asyncio

from app.models.individual import Individual
from app.models.item import Item
from app.models.sample import Sample
from app.models.scenario import Scenario
from app.models.study import Study
from app.models.surface_template import SurfaceTemplate
from tests.test_study_review import _login


@pytest_asyncio.fixture
async def own_study(db_session, laboratory) -> Study:
    study = Study(title="Own study", laboratory_id=laboratory.id, published=False)
    db_session.add(study)
    await db_session.commit()
    return study


async def test_null_empties_optional_fields(client, db_session, own_study, data_entrant):
    person = Individual(study_id=own_study.id, name="P1", age=30)
    sample = Sample(study_id=own_study.id, name="S1", elution_volume=50, area=2.5)
    item = Item(description="Knife")
    db_session.add_all([person, sample, item])
    await db_session.commit()
    template = SurfaceTemplate(item_id=item.id)
    db_session.add(template)
    await db_session.commit()

    _login(client, data_entrant)
    resp = await client.patch(f"/api/v1/individuals/{person.id}", json={"age": None})
    assert resp.status_code == 200, resp.text
    assert resp.json()["age"] is None and resp.json()["name"] == "P1"

    resp = await client.patch(f"/api/v1/samples/{sample.id}", json={"elution_volume": None, "area": None})
    assert resp.status_code == 200, resp.text
    assert resp.json()["elution_volume"] is None and resp.json()["area"] is None
    assert resp.json()["study_id"] == str(own_study.id)

    # E.g. a surface template switched from an item to a body part.
    resp = await client.patch(f"/api/v1/surface-templates/{template.id}", json={"item_id": None})
    assert resp.status_code == 200, resp.text
    assert resp.json()["item_id"] is None


async def test_null_leaves_required_fields_and_links_alone(client, db_session, own_study, data_entrant):
    from app.models.scenario_category import ScenarioCategory

    category = ScenarioCategory(name="Handling")
    db_session.add(category)
    await db_session.flush()
    scenario = Scenario(
        name="Handling", realistic=True, scenario_category_id=category.id, owning_study_id=own_study.id
    )
    scenario.studies.append(own_study)
    db_session.add(scenario)
    await db_session.commit()

    _login(client, data_entrant)
    # Links: null means "unchanged", unlike an empty list.
    resp = await client.patch(
        f"/api/v1/scenarios/{scenario.id}", json={"study_ids": None, "realistic": None}
    )
    assert resp.status_code == 200, resp.text
    assert [s["id"] for s in resp.json()["studies"]] == [str(own_study.id)]
    assert resp.json()["realistic"] is True  # NOT NULL

    # A NOT NULL column keeps its value.
    resp = await client.patch("/api/v1/users/me", json={"first_name": None, "table_sorts": None})
    assert resp.status_code == 200, resp.text
    assert resp.json()["first_name"] == data_entrant.first_name
