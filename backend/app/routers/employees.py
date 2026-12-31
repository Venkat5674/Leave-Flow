"""Employee management endpoints. Static `/me` route is registered before `/{employee_id}`."""
from fastapi import APIRouter, Depends, Query, status
from pymongo.database import Database

from app.dependencies.auth import get_current_user, get_db, require_roles
from app.models.constants import UserRole
from app.schemas.auth import UserPublic
from app.schemas.employee import EmployeeCreate, EmployeeUpdate, PaginatedEmployees
from app.services.auth_service import AuthService
from app.services.employee_service import EmployeeService

router = APIRouter(prefix="/employees", tags=["Employees"])


@router.get("/me", response_model=UserPublic)
def get_my_employee_profile(
    current_user: dict = Depends(get_current_user),
    db: Database = Depends(get_db),
):
    return AuthService(db).get_profile(current_user)


@router.get("", response_model=PaginatedEmployees)
def list_employees(
    search: str | None = Query(default=None),
    role: str | None = Query(default=None),
    department: str | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    current_user: dict = Depends(require_roles(UserRole.MANAGER, UserRole.HR)),
    db: Database = Depends(get_db),
):
    return EmployeeService(db).list_employees(
        current_user,
        search=search,
        role=role,
        department=department,
        is_active=is_active,
        page=page,
        limit=limit,
    )


@router.post("", response_model=UserPublic, status_code=status.HTTP_201_CREATED)
def create_employee(
    payload: EmployeeCreate,
    current_user: dict = Depends(require_roles(UserRole.HR)),
    db: Database = Depends(get_db),
):
    return EmployeeService(db).create_employee(payload)


@router.get("/{employee_id}", response_model=UserPublic)
def get_employee(
    employee_id: str,
    current_user: dict = Depends(get_current_user),
    db: Database = Depends(get_db),
):
    return EmployeeService(db).get_employee(employee_id, current_user)


@router.patch("/{employee_id}", response_model=UserPublic)
def update_employee(
    employee_id: str,
    payload: EmployeeUpdate,
    current_user: dict = Depends(require_roles(UserRole.HR)),
    db: Database = Depends(get_db),
):
    return EmployeeService(db).update_employee(employee_id, payload, current_user)
