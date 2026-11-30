"""Published versions: downloads read published studies from the version
frozen when they passed the quality check, so later changes only go public
once they passed it too. Study details stay live (minor edits)."""

import pytest
from sqlalchemy import select

from app.models.result import Result
from app.models.sample import Sample
from app.services.data_export.fields import DATASETS
from app.services.study_publication import freeze
from tests.test_data_models import API, _login, categories, other_lab, studies  # noqa: F401


def _all_columns(dataset_key: str) -> dict:
    return {"dataset": dataset_key, "columns": [f.key for f in DATASETS[dataset_key].fields]}


async def _preview(client, definition: dict) -> dict:
    resp = await client.post(f"{API}/preview", json=definition)
    assert resp.status_code == 200, resp.text
    return resp.json()


async def _freeze_public(db_session, studies) -> None:
    for key in ("public_a", "public_b"):
        await freeze(db_session, studies[key].id, None)
    await db_session.commit()


@pytest.mark.asyncio
@pytest.mark.parametrize("dataset_key", list(DATASETS))
async def test_frozen_version_downloads_exactly_like_the_live_data(
    client, db_session, studies, dataset_key
):
    """Every field of every dataset, read back from the frozen rows."""
    definition = _all_columns(dataset_key)
    live = await _preview(client, definition)
    await _freeze_public(db_session, studies)
    frozen = await _preview(client, definition)
    assert frozen["rows"] == live["rows"]
    assert (frozen["total_rows"], frozen["study_count"]) == (live["total_rows"], live["study_count"])


@pytest.mark.asyncio
async def test_public_keeps_the_checked_data_while_the_lab_changes_it(
    client, db_session, studies, regular_user
):
    await _freeze_public(db_session, studies)
    public_a = studies["public_a"]  # Belongs to regular_user's laboratory.
    result = (
        await db_session.execute(
            select(Result).join(Sample, Sample.id == Result.sample_id).where(Sample.study_id == public_a.id)
        )
    ).scalar_one()
    result.dna_concentration = 9.5
    public_a.title = "public_a corrected"  # A minor edit: goes public right away.
    await db_session.commit()

    definition = {"dataset": "results", "columns": ["study.title", "result.dna_concentration"]}
    guest = sorted((await _preview(client, definition))["rows"])
    assert guest == [["public_a corrected", 1.5], ["public_b", 2.5]]

    # Filters and filter choices work on the published values too.
    filtered = {
        **definition,
        "filters": [{"field": "result.dna_concentration", "op": "gt", "value": 2}],
    }
    assert (await _preview(client, filtered))["rows"] == [["public_b", 2.5]]
    values = (await client.get(f"{API}/catalog/results/fields/result.dna_concentration/values")).json()
    assert values == [1.5, 2.5]

    # The laboratory itself works with its current data.
    _login(client, regular_user)
    rows = sorted((await _preview(client, definition))["rows"])
    assert ["public_a corrected", 9.5] in rows
