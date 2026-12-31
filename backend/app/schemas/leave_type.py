"""Leave type schemas."""
from pydantic import BaseModel, Field, field_validator


class LeaveTypeCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=80)
    description: str = Field(default="", max_length=400)
    annual_allowance: int = Field(..., ge=0, le=365)
    is_active: bool = True

    @field_validator("name", "description")
    @classmethod
    def strip_text(cls, value: str) -> str:
        return value.strip()


class LeaveTypeUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=80)
    description: str | None = Field(default=None, max_length=400)
    annual_allowance: int | None = Field(default=None, ge=0, le=365)
    is_active: bool | None = None

    @field_validator("name", "description")
    @classmethod
    def strip_optional(cls, value: str | None) -> str | None:
        return value.strip() if value is not None else None


class LeaveTypeResponse(BaseModel):
    id: str
    name: str
    description: str
    annual_allowance: int
    is_active: bool
    created_at: str | None = None
