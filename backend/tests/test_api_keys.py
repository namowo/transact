from datetime import datetime, timedelta, timezone

from httpx import AsyncClient

API_KEYS = "/api/v1/auth/api-keys"
ME = "/api/v1/users/me"


def in_days(days: int) -> str:
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


async def test_api_key_authenticates_with_bearer_header(auth_client: AsyncClient):
    resp = await auth_client.post(API_KEYS, json={"name": "CI", "expires_at": in_days(30)})
    assert resp.status_code == 201, resp.text
    token = resp.json()["token"]

    auth_client.cookies.clear()
    assert (await auth_client.get(ME)).status_code == 401
    resp = await auth_client.get(ME, headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200, resp.text


async def test_api_key_needs_name_and_future_expiration(auth_client: AsyncClient):
    for payload in (
        {"expires_at": in_days(30)},
        {"name": "   ", "expires_at": in_days(30)},
        {"name": "CI"},
        {"name": "CI", "expires_at": in_days(-1)},
    ):
        resp = await auth_client.post(API_KEYS, json=payload)
        assert resp.status_code == 422, payload


def test_api_docs_offer_api_key_scheme():
    from app.main import app

    schemes = app.openapi()["components"]["securitySchemes"]
    assert schemes["API key"] == {
        "type": "http",
        "scheme": "bearer",
        "description": "An API key created under Profile → API keys.",
    }
