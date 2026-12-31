"""Leave request schemas."""
from datetime import date

from pydantic import BaseModel, Field, field_validator

from app.models.constants import LeaveStatus


class LeaveCreate(BaseModel):
    leave_type_id: str
    start_date: date
    end_date: date
    reason: str = Field(..., min_length=5, max_length=1000)

    @field_validator("reason")
    @classmethod
    def strip_reason(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 5:
            raise ValueError("Reason must be at least 5 characters.")
        return cleaned


class LeaveApproveRequest(BaseModel):
    reviewer_remarks: str = Field(default="", max_length=500)

    @field_validator("reviewer_remarks")
    @classmethod
    def strip_remarks(cls, value: str) -> str:
        return value.strip()


class LeaveRejectRequest(BaseModel):
    reviewer_remarks: str = Field(..., min_length=3, max_length=500)

    @field_validator("reviewer_remarks")
    @classmethod
    def require_reason(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise ValueError("Rejection reason must be at least 3 characters.")
        return cleaned


class LeaveResponse(BaseModel):
    id: str
    employee_id: str
    employee_name: str | None = None
    employee_code: str | None = None
    department: str | None = None
    manager_id: str | None = None
    manager_name: str | None = None
    leave_type_id: str
    leave_type_name: str | None = None
    start_date: str
    end_date: str
    total_days: int
    reason: str
    status: LeaveStatus
    reviewer_id: str | None = None
    reviewer_name: str | None = None
    reviewer_remarks: str | None = None
    reviewed_at: str | None = None
    created_at: str | None = None
    updated_at: str | None = None


class PaginatedLeaves(BaseModel):
    items: list[LeaveResponse]
    total: int
    page: int
    limit: int
    pages: int
