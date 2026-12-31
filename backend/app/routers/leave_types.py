"""Leave type configuration endpoints."""
from fastapi import APIRouter, Depends, Query, status
from pymongo.database import Database

from app.dependencies.auth import get_current_user, get_db, require_roles
from app.models.constants import UserRole
from app.schemas.leave_type import LeaveTypeCreate, LeaveTypeResponse, LeaveTypeUpdate
from app.services.leave_type_service import LeaveTypeService

router = APIRouter(prefix="/leave-types", tags=["Leave Types"])


@router.get("", response_model=list[LeaveTypeResponse])
def list_leave_types(
    active_only: bool = Query(default=False),
    current_user: dict = Depends(get_current_user),
    db: Database = Depends(get_db),
):
    enforce_active = active_only or current_user["role"] != UserRole.HR.value
    return LeaveTypeService(db).list_leave_types(active_only=enforce_active)


@router.post("", response_model=LeaveTypeResponse, status_code=status.HTTP_201_CREATED)
def create_leave_type(
    payload: LeaveTypeCreate,
    current_user: dict = Depends(require_roles(UserRole.HR)),
    db: Database = Depends(get_db),
):
    return LeaveTypeService(db).create_leave_type(payload)


@router.patch("/{leave_type_id}", response_model=LeaveTypeResponse)
def update_leave_type(
    leave_type_id: str,
    payload: LeaveTypeUpdate,
    current_user: dict = Depends(require_roles(UserRole.HR)),
    db: Database = Depends(get_db),
):
    return LeaveTypeService(db).update_leave_type(leave_type_id, payload)
