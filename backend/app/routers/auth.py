"""Authentication endpoints."""
from fastapi import APIRouter, Depends, Response
from pymongo.database import Database

from app.config import get_settings
from app.dependencies.auth import get_current_user, get_db
from app.schemas.auth import AuthResponse, LoginRequest, UserPublic
from app.services.auth_service import AuthService
from app.utils.security import ACCESS_COOKIE_NAME, CSRF_COOKIE_NAME

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, response: Response, db: Database = Depends(get_db)):
    settings = get_settings()
    user, access_token, csrf_token = AuthService(db).login(payload.email, payload.password)
    max_age = settings.access_token_expire_minutes * 60

    cookie_samesite = "none" if settings.is_production else "lax"

    # HttpOnly JWT cookie (not readable by JavaScript)
    response.set_cookie(
        key=ACCESS_COOKIE_NAME,
        value=access_token,
        httponly=True,
        secure=settings.is_production,
        samesite=cookie_samesite,
        max_age=max_age,
        path="/",
    )
    # Readable CSRF cookie for double-submit CSRF protection on mutating requests
    response.set_cookie(
        key=CSRF_COOKIE_NAME,
        value=csrf_token,
        httponly=False,
        secure=settings.is_production,
        samesite=cookie_samesite,
        max_age=max_age,
        path="/",
    )
    return {"user": user, "csrf_token": csrf_token, "message": "Login successful."}


@router.post("/logout")
def logout(response: Response):
    settings = get_settings()
    cookie_samesite = "none" if settings.is_production else "lax"
    response.delete_cookie(
        key=ACCESS_COOKIE_NAME,
        path="/",
        secure=settings.is_production,
        samesite=cookie_samesite,
    )
    response.delete_cookie(
        key=CSRF_COOKIE_NAME,
        path="/",
        secure=settings.is_production,
        samesite=cookie_samesite,
    )
    return {"message": "Logged out successfully."}


@router.get("/me", response_model=UserPublic)
def get_me(current_user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    return AuthService(db).get_profile(current_user)
