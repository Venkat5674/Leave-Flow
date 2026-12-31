"""Role-specific dashboard endpoints."""
from fastapi import APIRouter, Depends
from pymongo.database import Database

from app.dependencies.auth import get_current_user, get_db, require_roles
from app.models.constants import UserRole
from app.schemas.dashboard import (
    EmployeeDashboardResponse,
    HRDashboardResponse,
    ManagerDashboardResponse,
)
from app.services.dashboard_service import DashboardService

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/employee", response_model=EmployeeDashboardResponse)
def employee_dashboard(
    current_user: dict = Depends(get_current_user),
    db: Database = Depends(get_db),
):
    return DashboardService(db).employee_dashboard(current_user)


@router.get("/manager", response_model=ManagerDashboardResponse)
def manager_dashboard(
    current_user: dict = Depends(require_roles(UserRole.MANAGER, UserRole.HR)),
    db: Database = Depends(get_db),
):
    return DashboardService(db).manager_dashboard(current_user)


@router.get("/hr", response_model=HRDashboardResponse)
def hr_dashboard(
    current_user: dict = Depends(require_roles(UserRole.HR)),
    db: Database = Depends(get_db),
):
    return DashboardService(db).hr_dashboard()
