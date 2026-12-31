"""Dashboard statistics and chart schemas."""
from pydantic import BaseModel

from app.schemas.balance import LeaveBalanceResponse
from app.schemas.leave_request import LeaveResponse


class ChartDatum(BaseModel):
    name: str
    value: int


class UtilisationItem(BaseModel):
    leave_type_id: str
    name: str
    allocated_days: int
    used_days: int
    remaining_days: int


class EmployeeDashboardResponse(BaseModel):
    year: int
    total_available_days: int
    total_allocated_days: int
    total_used_days: int
    approved_requests: int
    pending_requests: int
    rejected_requests: int
    cancelled_requests: int
    balances: list[LeaveBalanceResponse]
    recent_requests: list[LeaveResponse]


class ManagerDashboardResponse(BaseModel):
    total_team_members: int
    pending_approvals: int
    approved_requests: int
    rejected_requests: int
    on_leave_today: int
    status_breakdown: list[ChartDatum]
    recent_team_activity: list[LeaveResponse]


class HRDashboardResponse(BaseModel):
    year: int
    total_employees: int
    active_employees: int
    total_leave_requests: int
    pending_requests: int
    approved_requests: int
    rejected_requests: int
    on_leave_today: int
    utilisation_by_type: list[UtilisationItem]
    status_distribution: list[ChartDatum]
    department_headcount: list[ChartDatum]
    recent_requests: list[LeaveResponse]
