"""Employee management schemas."""
from pydantic import BaseModel, EmailStr, Field, field_validator

from app.models.constants import UserRole
from app.schemas.auth import UserPublic


class EmployeeCreate(BaseModel):
    employee_code: str = Field(..., min_length=2, max_length=30)
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    role: UserRole = UserRole.EMPLOYEE
    department: str = Field(..., min_length=2, max_length=80)
    designation: str = Field(..., min_length=2, max_length=100)
    manager_id: str | None = None

    @field_validator("employee_code")
    @classmethod
    def normalize_code(cls, value: str) -> str:
        return value.strip().upper()

    @field_validator("full_name", "department", "designation")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty.")
        return cleaned


class EmployeeUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    role: UserRole | None = None
    department: str | None = Field(default=None, min_length=2, max_length=80)
    designation: str | None = Field(default=None, min_length=2, max_length=100)
    manager_id: str | None = None
    is_active: bool | None = None
    password: str | None = Field(default=None, min_length=8, max_length=128)

    @field_validator("full_name", "department", "designation")
    @classmethod
    def strip_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty.")
        return cleaned


class PaginatedEmployees(BaseModel):
    items: list[UserPublic]
    total: int
    page: int
    limit: int
    pages: int
