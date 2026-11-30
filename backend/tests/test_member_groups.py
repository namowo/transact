"""Every laboratory has a member group granting data entry, which everyone
joining the laboratory is added to."""

import pytest
import pytest_asyncio
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.routers import users as users_router
from app.core.permission_catalog import Permission, SystemGroup
from app.core.security import create_access_token
from app.crud.user_group import get_member_group
from app.models.laboratory import Laboratory
from app.models.lab_membership_request import LabMembershipRequest
from app.models.user import User
from tests.conftest import _make_user

ME = "/api/v1/users/me"


def _login(client, user: User):
    client.cookies.clear()
    client.cookies.update({"access_token": create_access_token(subject=str(user.id))})
    return client


async def _me(client, user: User) -> dict:
    return (await _login(client, user).get(ME)).json()


def _member_group_ids(me: dict) -> list[str]:
    return [g["id"] for g in me["groups"] if g["is_default"]]


@pytest_asyncio.fixture
async def founder(db_session: AsyncSession, laboratory: Laboratory) -> User:
    """Lab admin of `laboratory`, in its member group like a real founder."""
    user = await _make_user(
        db_session,
        laboratory,
        email="founder@example.com",
        groups=[SystemGroup.LAB_ADMINISTRATOR, await get_member_group(db_session, laboratory.id)],
    )
    return user


@pytest_asyncio.fixture
async def other_lab(db_session: AsyncSession) -> Laboratory:
    lab = Laboratory(
        laboratory_name="Other Lab", institutional_affiliation="x", city="x", country="x"
    )
    db_session.add(lab)
    await db_session.commit()
    await db_session.refresh(lab)
    return lab


@pytest.mark.asyncio
async def test_approved_join_request_adds_member_group(
    client, db_session, laboratory, founder, monkeypatch
):
    newcomer = await _make_user(db_session, None, email="newcomer@example.com")
    request = LabMembershipRequest(user_id=newcomer.id, laboratory_id=laboratory.id)
    db_session.add(request)
    await db_session.commit()

    from app.api.routers import lab_membership_requests as router

    async def no_mail(*args, **kwargs):
        return None

    monkeypatch.setattr(router, "send_membership_approved_mail", no_mail)
    response = await _login(client, founder).post(
        f"/api/v1/lab-membership-requests/{request.id}/approve"
    )
    assert response.status_code == 200, response.text

    me = await _me(client, newcomer)
    assert me["laboratory_id"] == str(laboratory.id)
    assert Permission.ENTER_DATA.value in me["permissions"]
    assert _member_group_ids(me) == _member_group_ids(await _me(client, founder))


@pytest.mark.asyncio
async def test_invited_user_joins_member_group(client, laboratory, founder, monkeypatch):
    async def no_mail(*args, **kwargs):
        return None

    monkeypatch.setattr(users_router, "send_invitation_mail", no_mail)
    response = await _login(client, founder).post(
        "/api/v1/users/invite",
        json={"email": "ina@example.com", "first_name": "Ina", "last_name": "Vitee"},
    )
    assert response.status_code == 201, response.text
    assert [g["is_default"] for g in response.json()["groups"]] == [True]


@pytest.mark.asyncio
async def test_moving_user_switches_member_group(
    superuser_client, db_session, laboratory, other_lab
):
    group = await get_member_group(db_session, laboratory.id)
    user = await _make_user(db_session, laboratory, email="mover@example.com", groups=[group])

    response = await superuser_client.post(
        f"/api/v1/users/{user.id}/set-laboratory", json={"laboratory_id": str(other_lab.id)}
    )
    assert response.status_code == 200, response.text
    other_group = await get_member_group(db_session, other_lab.id)
    assert [g["id"] for g in response.json()["groups"]] == [str(other_group.id)]


@pytest.mark.asyncio
async def test_lab_admin_can_take_member_out_of_member_group(
    client, db_session, laboratory, founder
):
    group = await get_member_group(db_session, laboratory.id)
    member = await _make_user(db_session, laboratory, email="member@example.com", groups=[group])

    response = await _login(client, founder).put(
        f"/api/v1/users/{member.id}/groups", json={"group_ids": []}
    )
    assert response.status_code == 200, response.text
    assert Permission.ENTER_DATA.value not in (await _me(client, member))["permissions"]


@pytest.mark.asyncio
async def test_member_group_cannot_be_deleted(client, db_session, laboratory, founder):
    group = await get_member_group(db_session, laboratory.id)
    await db_session.commit()
    response = await _login(client, founder).delete(f"/api/v1/user-groups/{group.id}")
    assert response.status_code == 400


# --- Methods -----------------------------------------------------------------

PCR = "/api/v1/pcr-methods"


@pytest.mark.asyncio
async def test_member_manages_own_laboratory_methods_only(
    client, db_session, laboratory, other_lab
):
    group = await get_member_group(db_session, laboratory.id)
    member = await _make_user(db_session, laboratory, email="member@example.com", groups=[group])
    _login(client, member)

    created = await client.post(PCR, json={"laboratory_id": str(laboratory.id), "no_of_cycles": 30})
    assert created.status_code == 201, created.text
    method_id = created.json()["id"]
    response = await client.patch(f"{PCR}/{method_id}", json={"no_of_cycles": 32})
    assert response.status_code == 200, response.text

    # Not for another laboratory, and not moving one there.
    response = await client.post(PCR, json={"laboratory_id": str(other_lab.id)})
    assert response.status_code == 403
    response = await client.patch(
        f"{PCR}/{method_id}", json={"laboratory_id": str(other_lab.id)}
    )
    assert response.status_code == 403

    assert (await client.delete(f"{PCR}/{method_id}")).status_code == 204


@pytest.mark.asyncio
async def test_cannot_change_other_laboratory_methods(client, db_session, laboratory, other_lab):
    from app.models.pcr_method import PCRMethod

    theirs = PCRMethod(laboratory_id=other_lab.id)
    db_session.add(theirs)
    await db_session.commit()
    group = await get_member_group(db_session, laboratory.id)
    member = await _make_user(db_session, laboratory, email="member@example.com", groups=[group])
    _login(client, member)

    assert (await client.patch(f"{PCR}/{theirs.id}", json={"no_of_cycles": 1})).status_code == 403
    assert (await client.delete(f"{PCR}/{theirs.id}")).status_code == 403


@pytest.mark.asyncio
async def test_user_without_methods_permission_cannot_add_methods(
    client, db_session, laboratory
):
    outsider = await _make_user(db_session, laboratory, email="plain@example.com")
    response = await _login(client, outsider).post(
        PCR, json={"laboratory_id": str(laboratory.id)}
    )
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_lab_admin_grants_methods_permission_with_own_group(
    client, db_session, laboratory, founder
):
    """A lab admin can hand out managing methods without data entry."""
    plain = await _make_user(db_session, laboratory, email="plain@example.com")
    _login(client, founder)
    response = await client.post(
        "/api/v1/user-groups",
        json={
            "name": "Method managers",
            "permissions": [Permission.MANAGE_LAB_METHODS.value],
            "laboratory_id": str(laboratory.id),
        },
    )
    assert response.status_code == 201, response.text
    response = await client.put(
        f"/api/v1/users/{plain.id}/groups", json={"group_ids": [response.json()["id"]]}
    )
    assert response.status_code == 200, response.text

    me = await _me(client, plain)
    assert Permission.MANAGE_LAB_METHODS.value in me["permissions"]
    assert Permission.ENTER_DATA.value not in me["permissions"]
    response = await _login(client, plain).post(
        PCR, json={"laboratory_id": str(laboratory.id)}
    )
    assert response.status_code == 201, response.text
