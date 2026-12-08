import enum
from datetime import datetime, timezone
from typing import AsyncGenerator, Optional
from uuid import UUID

import jwt
from fastapi import Cookie, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.db import SessionLocal, async_session_maker
from app.core.security import decode_access_token, hash_token
from app.core.permission_catalog import Permission
from app.crud.api_key import crud_api_key
from app.crud.webauthn_credential import crud_webauthn_credential
from app.models.user import User


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


async def get_async_session() -> AsyncGenerator[AsyncSession, None]:
    async with async_session_maker() as session:
        yield session


credentials_exception = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Could not validate credentials",
)


TWO_FACTOR_SETUP_REQUIRED = "Set up two-factor authentication to continue."

two_factor_setup_exception = HTTPException(
    status_code=status.HTTP_403_FORBIDDEN,
    detail=TWO_FACTOR_SETUP_REQUIRED,
)


async def _resolve_session(
    token: Optional[str], db: AsyncSession
) -> tuple[Optional[User], bool]:
    """The user of a session token, and whether its sign-in used a second
    factor."""
    if token is None:
        return None, False
    try:
        payload = decode_access_token(token)
        user_id = payload.get("sub")
    except jwt.PyJWTError:
        return None, False
    if user_id is None:
        return None, False
    try:
        user = await db.get(User, UUID(user_id))
    except ValueError:
        return None, False
    return user, bool(payload.get("mfa"))


class SessionAccess(enum.Enum):
    FULL = "full"
    # Two-factor authentication is required but the user has no second factor
    # yet: they may only set one up.
    SETUP_ONLY = "setup_only"
    # Signed in without the second factor the user has (e.g. a session from
    # before two-factor authentication was required): sign in again.
    NONE = "none"


async def session_access(db: AsyncSession, user: User, mfa: bool) -> SessionAccess:
    if mfa or not settings.TWO_FACTOR_REQUIRED:
        return SessionAccess.FULL
    if user.totp_enabled or await crud_webauthn_credential.exists_for_user(db, user):
        return SessionAccess.NONE
    return SessionAccess.SETUP_ONLY


def _cookie_token(
    access_token: Optional[str] = Cookie(
        default=None, alias=settings.ACCESS_TOKEN_COOKIE_NAME
    ),
) -> Optional[str]:
    return access_token


# Declared as a security scheme so the API docs offer an "Authorize" button
# for API keys. auto_error=False: a missing header falls back to the cookie.
_api_key_scheme = HTTPBearer(
    auto_error=False,
    scheme_name="API key",
    description="An API key created under Profile → API keys.",
)


def _bearer_token(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_api_key_scheme),
) -> Optional[str]:
    return credentials.credentials if credentials else None


async def _resolve_user_from_api_key(
    token: Optional[str], db: AsyncSession
) -> Optional[User]:
    if token is None:
        return None
    api_key = await crud_api_key.get_by_hash(db, hash_token(token))
    if api_key is None:
        return None
    if api_key.expires_at is not None:
        expires_at = api_key.expires_at
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at < datetime.now(timezone.utc):
            return None
    await crud_api_key.touch_last_used(db, api_key)
    return await db.get(User, api_key.user_id)


async def _resolve(
    cookie_token: Optional[str], bearer_token: Optional[str], db: AsyncSession
) -> tuple[Optional[User], SessionAccess]:
    user, mfa = await _resolve_session(cookie_token, db)
    if user is not None:
        return user, await session_access(db, user, mfa)
    # API keys are created from a full session, so they count as one.
    user = await _resolve_user_from_api_key(bearer_token, db)
    return user, SessionAccess.FULL


async def get_current_user(
    cookie_token: Optional[str] = Depends(_cookie_token),
    bearer_token: Optional[str] = Depends(_bearer_token),
    db: AsyncSession = Depends(get_async_session),
) -> User:
    user, access = await _resolve(cookie_token, bearer_token, db)
    if user is None or access is SessionAccess.NONE:
        raise credentials_exception
    if access is SessionAccess.SETUP_ONLY:
        raise two_factor_setup_exception
    return user


async def current_session_user(
    cookie_token: Optional[str] = Depends(_cookie_token),
    bearer_token: Optional[str] = Depends(_bearer_token),
    db: AsyncSession = Depends(get_async_session),
) -> User:
    """Like `current_active_user`, but also lets a user in who still has to
    set up a second factor (`user.two_factor_setup_required`). Only for
    endpoints needed to do that."""
    user, access = await _resolve(cookie_token, bearer_token, db)
    if user is None or access is SessionAccess.NONE:
        raise credentials_exception
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Inactive user")
    user.two_factor_setup_required = access is SessionAccess.SETUP_ONLY
    return user


async def current_optional_user(
    cookie_token: Optional[str] = Depends(_cookie_token),
    bearer_token: Optional[str] = Depends(_bearer_token),
    db: AsyncSession = Depends(get_async_session),
) -> Optional[User]:
    user, access = await _resolve(cookie_token, bearer_token, db)
    return user if access is SessionAccess.FULL else None


async def current_active_user(user: User = Depends(get_current_user)) -> User:
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Inactive user")
    return user


def require(*permissions: Permission):
    """Dependency returning the active user if they hold any of `permissions`.

    Laboratory-scoped permissions only say the user may act within their own
    laboratory; endpoints still have to check which laboratory is affected
    (see app.core.permissions)."""

    async def dependency(user: User = Depends(current_active_user)) -> User:
        if not any(user.can(permission) for permission in permissions):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="The user doesn't have enough privileges",
            )
        return user

    return dependency


current_user_manager = require(Permission.MANAGE_USERS)
current_laboratory_manager = require(Permission.MANAGE_LABORATORIES)
current_quality_checker = require(Permission.QUALITY_CHECK)
current_catalog_editor = require(Permission.EDIT_CATALOG)
current_catalog_deleter = require(Permission.DELETE_CATALOG)
# Methods are further restricted per laboratory by
# app.core.permissions.assert_manages_methods.
# Which laboratories' methods is further restricted by
# app.core.permissions.assert_manages_methods.
current_method_manager = require(
    Permission.MANAGE_METHODS,
    Permission.MANAGE_LAB_METHODS,
    Permission.EDIT_ALL_LABORATORY_DATA,
)
current_site_settings_manager = require(Permission.MANAGE_SITE_SETTINGS)
# Study data is further restricted per study by app.core.permissions.
current_data_editor = require(
    Permission.ENTER_DATA, Permission.EDIT_ALL_LABORATORY_DATA
)
# Anyone who manages users: of every laboratory, or of their own.
current_member_manager = require(
    Permission.MANAGE_USERS, Permission.MANAGE_LAB_MEMBERS
)


def manages_laboratory_members(user: User, laboratory_id: Optional[UUID]) -> bool:
    return user.can(Permission.MANAGE_USERS) or user.can_in_laboratory(
        Permission.MANAGE_LAB_MEMBERS, laboratory_id
    )


def assert_manages_laboratory(user: User, laboratory_id: Optional[UUID]) -> None:
    """Raise 403 unless `user` manages the members of `laboratory_id`."""
    if not manages_laboratory_members(user, laboratory_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only manage users in your own laboratory.",
        )


# Alias kept for readability where "any authenticated user" is meant.
current_user = get_current_user
