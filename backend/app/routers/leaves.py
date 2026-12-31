"""Leave request endpoints. Static `/me` and `/team` routes registered before `/{leave_id}`."""
from fastapi import APIRouter, Depends, Query, status
from pymongo.database import Database

from app.dependencies.auth import get_current_user, get_db, require_roles
from app.models.constants import LeaveStatus, UserRole
from app.schemas.leave_request import (
    LeaveApproveRequest,
    LeaveCreate,
    LeaveRejectRequest,
    LeaveResponse,
    PaginatedLeaves,
)
from app.services.leave_service import LeaveService

router = APIRouter(prefix="/leaves", tags=["Leave Requests"])


@router.post("", response_model=LeaveResponse, status_code=status.HTTP_201_CREATED)
def submit_leave(
    payload: LeaveCreate,
    current_user: dict = Depends(get_current_user),
    db: Database = Depends(get_db),
):
    return LeaveService(db).submit_leave(current_user, payload)


@router.get("/me", response_model=PaginatedLeaves)
def get_my_leaves(
    status_filter: LeaveStatus | None = Query(default=None, alias="status"),
    leave_type_id: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    current_user: dict = Depends(get_current_user),
    db: Database = Depends(get_db),
):
    return LeaveService(db).list_my_leaves(
        current_user,
        status=status_filter.value if status_filter else None,
        leave_type_id=leave_type_id,
        page=page,
        limit=limit,
    )


@router.get("/team", response_model=PaginatedLeaves)
def get_team_leaves(
    employee_id: str | None = Query(default=None),
    status_filter: LeaveStatus | None = Query(default=None, alias="status"),
    leave_type_id: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    current_user: dict = Depends(require_roles(UserRole.MANAGER, UserRole.HR)),
    db: Database = Depends(get_db),
):
    return LeaveService(db).list_team_leaves(
        current_user,
        employee_id=employee_id,
        status=status_filter.value if status_filter else None,
        leave_type_id=leave_type_id,
        page=page,
        limit=limit,
    )


@router.get("", response_model=PaginatedLeaves)
def list_all_leaves(
    employee_id: str | None = Query(default=None),
    status_filter: LeaveStatus | None = Query(default=None, alias="status"),
    leave_type_id: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    current_user: dict = Depends(require_roles(UserRole.HR)),
    db: Database = Depends(get_db),
):
    return LeaveService(db).list_all_leaves(
        employee_id=employee_id,
        status=status_filter.value if status_filter else None,
        leave_type_id=leave_type_id,
        page=page,
        limit=limit,
    )


@router.get("/{leave_id}", response_model=LeaveResponse)
def get_leave_detail(
    leave_id: str,
    current_user: dict = Depends(get_current_user),
    db: Database = Depends(get_db),
):
    return LeaveService(db).get_leave_by_id(leave_id, current_user)


@router.patch("/{leave_id}/approve", response_model=LeaveResponse)
def approve_leave(
    leave_id: str,
    payload: LeaveApproveRequest | None = None,
    current_user: dict = Depends(require_roles(UserRole.MANAGER, UserRole.HR)),
    db: Database = Depends(get_db),
):
    return LeaveService(db).approve_leave(
        leave_id,
        current_user,
        payload or LeaveApproveRequest(),
    )


@router.patch("/{leave_id}/reject", response_model=LeaveResponse)
def reject_leave(
    leave_id: str,
    payload: LeaveRejectRequest,
    current_user: dict = Depends(require_roles(UserRole.MANAGER, UserRole.HR)),
    db: Database = Depends(get_db),
):
    return LeaveService(db).reject_leave(leave_id, current_user, payload)


@router.patch("/{leave_id}/cancel", response_model=LeaveResponse)
def cancel_leave(
    leave_id: str,
    current_user: dict = Depends(get_current_user),
    db: Database = Depends(get_db),
):
    return LeaveService(db).cancel_leave(leave_id, current_user)
