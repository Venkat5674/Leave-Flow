"""Authentication schemas."""
from pydantic import BaseModel, EmailStr, Field

from app.models.constants import UserRole


class UserSummary(BaseModel):
    id: str
    employee_code: str
    full_name: str
    email: str
    role: UserRole
    department: str
    designation: str


class UserPublic(BaseModel):
    id: str
    employee_code: str
    full_name: str
    email: str
    role: UserRole
    department: str
    designation: str
    manager_id: str | None = None
    manager_name: str | None = None
    is_active: bool
    created_at: str | None = None
    updated_at: str | None = None


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class AuthResponse(BaseModel):
    user: UserPublic
    csrf_token: str
    message: str = "Login successful."
