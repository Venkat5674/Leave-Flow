"""FastAPI dependencies for database access, JWT cookie/header auth, CSRF, and RBAC."""
from typing import Any, Callable

from fastapi import Depends, Request
from pymongo.database import Database

from app.database import mongo_manager
from app.models.constants import UserRole
from app.repositories.user_repo import UserRepository
from app.utils.exceptions import ForbiddenError, UnauthorizedError
from app.utils.objectid import parse_object_id
from app.utils.security import (
    ACCESS_COOKIE_NAME,
    CSRF_COOKIE_NAME,
    CSRF_HEADER_NAME,
    csrf_tokens_match,
    decode_access_token,
)

SAFE_HTTP_METHODS = {"GET", "HEAD", "OPTIONS"}


def get_db() -> Database:
    return mongo_manager.get_database()


def _extract_token_and_verify_csrf(request: Request) -> str:
    """Extract JWT from Bearer header or HttpOnly cookie, checking CSRF for cookie mutations."""
    auth_header = request.headers.get("authorization", "")
    token: str | None = None
    used_cookie = False

    if auth_header.lower().startswith("bearer "):
        token = auth_header[7:].strip()
    else:
        cookie_token = request.cookies.get(ACCESS_COOKIE_NAME)
        if cookie_token:
            token = cookie_token
            used_cookie = True

    if not token:
        raise UnauthorizedError("Authentication required. Please sign in.")

    # Double-submit CSRF check for state-changing cookie-authenticated requests
    if used_cookie and request.method.upper() not in SAFE_HTTP_METHODS:
        csrf_cookie = request.cookies.get(CSRF_COOKIE_NAME)
        csrf_header = request.headers.get(CSRF_HEADER_NAME)
        if not csrf_tokens_match(csrf_cookie, csrf_header):
            raise ForbiddenError("Invalid or missing CSRF token.")

    return token


def get_current_user(request: Request) -> dict[str, Any]:
    """Authenticate user via Authorization Bearer token OR HttpOnly access cookie."""
    token = _extract_token_and_verify_csrf(request)
    payload = decode_access_token(token)
    user_oid = parse_object_id(payload["sub"], "user_id")

    # Resolve DB via FastAPI dependency overrides if present (supports isolated test DB)
    db_provider = request.app.dependency_overrides.get(get_db, get_db)
    db: Database = db_provider()
    user = UserRepository(db).find_by_id(user_oid)

    if not user:
        raise UnauthorizedError("User account no longer exists.")

    if not user.get("is_active", True):
        raise ForbiddenError("Your account has been deactivated. Please contact HR.")

    return user


def require_roles(*allowed_roles: UserRole) -> Callable[..., dict[str, Any]]:
    allowed_values = {role.value for role in allowed_roles}

    def _checker(current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
        if current_user["role"] not in allowed_values:
            raise ForbiddenError("You do not have permission to access this resource.")
        return current_user

    return _checker
