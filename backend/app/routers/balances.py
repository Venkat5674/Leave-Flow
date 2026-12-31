"""Leave balance endpoints. Static `/me` route is registered before `/{employee_id}`."""
from fastapi import APIRouter, Depends, Query
from pymongo.database import Database

from app.dependencies.auth import get_current_user, get_db, require_roles
from app.models.constants import UserRole
from app.schemas.balance import BalanceAllocationRequest, LeaveBalanceResponse
from app.services.balance_service import LeaveBalanceService

router = APIRouter(prefix="/balances", tags=["Leave Balances"])


@router.get("/me", response_model=list[LeaveBalanceResponse])
def get_my_balances(
    year: int | None = Query(default=None, ge=2020, le=2100),
    current_user: dict = Depends(get_current_user),
    db: Database = Depends(get_db),
):
    return LeaveBalanceService(db).get_my_balances(current_user, year=year)


@router.get("/{employee_id}", response_model=list[LeaveBalanceResponse])
def get_employee_balances(
    employee_id: str,
    year: int | None = Query(default=None, ge=2020, le=2100),
    current_user: dict = Depends(get_current_user),
    db: Database = Depends(get_db),
):
    return LeaveBalanceService(db).get_balances_for_employee(employee_id, current_user, year=year)


@router.put("/{employee_id}", response_model=list[LeaveBalanceResponse])
def allocate_employee_balances(
    employee_id: str,
    payload: BalanceAllocationRequest,
    current_user: dict = Depends(require_roles(UserRole.HR)),
    db: Database = Depends(get_db),
):
    return LeaveBalanceService(db).allocate_balances(employee_id, payload)
