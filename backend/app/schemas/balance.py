"""Leave balance and HR allocation schemas."""
from pydantic import BaseModel, Field


class LeaveBalanceResponse(BaseModel):
    id: str
    employee_id: str
    employee_name: str | None = None
    employee_code: str | None = None
    leave_type_id: str
    leave_type_name: str | None = None
    year: int
    allocated_days: int
    used_days: int
    remaining_days: int
    updated_at: str | None = None


class BalanceAllocationItem(BaseModel):
    leave_type_id: str
    year: int = Field(..., ge=2020, le=2100)
    allocated_days: int = Field(..., ge=0, le=365)


class BalanceAllocationRequest(BaseModel):
    allocations: list[BalanceAllocationItem] = Field(..., min_length=1)
