"""Contact templates and contacts link several surfaces per side, and
contact template surfaces can be marked as planned for sampling."""

import pytest_asyncio

from app.models.individual import Individual
from app.models.scenario import Scenario
from app.models.scenario_category import ScenarioCategory
from app.models.study import Study
from tests.test_study_review import _login


@pytest_asyncio.fixture
async def scenario(db_session, laboratory) -> Scenario:
    study = Study(title="Surfaces study", laboratory_id=laboratory.id, published=False)
    category = ScenarioCategory(name="Handling")
    db_session.add_all([study, category])
    await db_session.flush()
    scenario = Scenario(
        name="Handshake", realistic=True, scenario_category_id=category.id, owning_study_id=study.id
    )
    scenario.studies.append(study)
    db_session.add(scenario)
    await db_session.commit()
    return scenario


async def _surface_template(client) -> str:
    response = await client.post("/api/v1/surface-templates", json={})
    assert response.status_code == 201, response.text
    return response.json()["id"]


async def test_contact_template_sides_hold_several_surfaces(client, scenario, data_entrant):
    _login(client, data_entrant)
    hand, palm, fingers = [await _surface_template(client) for _ in range(3)]

    response = await client.post(
        "/api/v1/contact-templates",
        json={
            "scenario_ids": [str(scenario.id)],
            "donor_surface_templates": [{"surface_template_id": hand}],
            "recipient_surface_templates": [
                {"surface_template_id": palm, "sampled": True},
                {"surface_template_id": fingers, "sampled": False},
            ],
        },
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert [link["surface_template_id"] for link in body["recipient_surface_templates"]] == [palm, fingers]
    assert [link["sampled"] for link in body["recipient_surface_templates"]] == [True, False]
    assert body["recipient_surface_templates"][0]["surface_template"]["id"] == palm
    # The first surface stands for the side.
    assert body["recipient_surface_template_id"] == palm
    assert body["donor_surface_template_id"] == hand

    # Reorder and re-mark in place; the donor side is left alone.
    response = await client.patch(
        f"/api/v1/contact-templates/{body['id']}",
        json={
            "recipient_surface_templates": [
                {"surface_template_id": fingers, "sampled": True},
                {"surface_template_id": palm, "sampled": True},
            ],
        },
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert [link["surface_template_id"] for link in body["recipient_surface_templates"]] == [fingers, palm]
    assert all(link["sampled"] for link in body["recipient_surface_templates"])
    assert [link["surface_template_id"] for link in body["donor_surface_templates"]] == [hand]

    # A surface can move to the other side in the same request.
    response = await client.patch(
        f"/api/v1/contact-templates/{body['id']}",
        json={
            "donor_surface_templates": [{"surface_template_id": hand}, {"surface_template_id": palm}],
            "recipient_surface_templates": [{"surface_template_id": fingers}],
        },
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert [link["surface_template_id"] for link in body["donor_surface_templates"]] == [hand, palm]
    assert [link["surface_template_id"] for link in body["recipient_surface_templates"]] == [fingers]

    # Other fields can be saved without touching the surfaces.
    response = await client.patch(f"/api/v1/contact-templates/{body['id']}", json={"name": "Grip"})
    assert response.status_code == 200, response.text
    assert len(response.json()["donor_surface_templates"]) == 2


async def test_surface_template_used_twice_is_rejected(client, scenario, data_entrant):
    _login(client, data_entrant)
    hand = await _surface_template(client)
    response = await client.post(
        "/api/v1/contact-templates",
        json={
            "scenario_ids": [str(scenario.id)],
            "donor_surface_templates": [{"surface_template_id": hand}],
            "recipient_surface_templates": [{"surface_template_id": hand}],
        },
    )
    assert response.status_code == 422


async def test_single_surface_shorthand_still_works(client, scenario, data_entrant):
    _login(client, data_entrant)
    hand, blade = await _surface_template(client), await _surface_template(client)
    response = await client.post(
        "/api/v1/contact-templates",
        json={
            "scenario_ids": [str(scenario.id)],
            "donor_surface_template_id": hand,
            "recipient_surface_template_id": blade,
        },
    )
    assert response.status_code == 201, response.text
    template_id = response.json()["id"]
    assert response.json()["recipient_surface_template_id"] == blade

    response = await client.patch(
        f"/api/v1/contact-templates/{template_id}", json={"recipient_surface_template_id": None}
    )
    assert response.status_code == 200, response.text
    assert response.json()["recipient_surface_templates"] == []
    assert response.json()["donor_surface_template_id"] == hand


async def test_contact_sides_hold_several_surfaces(client, db_session, scenario, data_entrant):
    person = Individual(study_id=scenario.owning_study_id, name="P1", age=30)
    db_session.add(person)
    await db_session.commit()

    _login(client, data_entrant)
    hand, palm, fingers = [await _surface_template(client) for _ in range(3)]
    template = (
        await client.post(
            "/api/v1/contact-templates",
            json={
                "scenario_ids": [str(scenario.id)],
                "donor_surface_templates": [{"surface_template_id": hand}],
                "recipient_surface_templates": [
                    {"surface_template_id": palm, "sampled": True},
                    {"surface_template_id": fingers},
                ],
            },
        )
    ).json()

    async def surface(template_id: str) -> str:
        response = await client.post(
            "/api/v1/surfaces",
            json={"surface_template_id": template_id, "individual_id": str(person.id)},
        )
        assert response.status_code == 201, response.text
        return response.json()["id"]

    donor, recipient_palm, recipient_fingers = [await surface(t) for t in (hand, palm, fingers)]
    response = await client.post(
        "/api/v1/contacts",
        json={
            "contact_template_id": template["id"],
            "donor_surface_ids": [donor],
            "recipient_surface_ids": [recipient_palm, recipient_fingers],
        },
    )
    assert response.status_code == 201, response.text
    contact = response.json()
    assert [s["id"] for s in contact["recipient_surfaces"]] == [recipient_palm, recipient_fingers]
    assert contact["recipient_surface_id"] == recipient_palm
    assert contact["donor_surface"]["id"] == donor

    # A sample from the second recipient surface belongs to the study.
    response = await client.post(
        "/api/v1/samples",
        json={"name": "S1", "contact_id": contact["id"], "surface_id": recipient_fingers},
    )
    assert response.status_code == 201, response.text
    response = await client.get(
        "/api/v1/samples", params={"study_id": str(scenario.owning_study_id)}
    )
    assert response.status_code == 200, response.text
    assert [s["name"] for s in response.json()] == ["S1"]

    response = await client.patch(
        f"/api/v1/contacts/{contact['id']}", json={"recipient_surface_ids": [recipient_fingers]}
    )
    assert response.status_code == 200, response.text
    assert [s["id"] for s in response.json()["recipient_surfaces"]] == [recipient_fingers]
    assert [s["id"] for s in response.json()["donor_surfaces"]] == [donor]
