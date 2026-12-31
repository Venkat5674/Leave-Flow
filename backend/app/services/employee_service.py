"""Employee management business logic."""
import math
from typing import Any

from pymongo.database import Database
from pymongo.errors import DuplicateKeyError

from app.database import run_in_transaction
from app.models.constants import UserRole
from app.repositories.balance_repo import LeaveBalanceRepository
from app.repositories.leave_type_repo import LeaveTypeRepository
from app.repositories.user_repo import UserRepository
from app.schemas.employee import EmployeeCreate, EmployeeUpdate
from app.services.serializers import serialize_user
from app.utils.dates import today_utc
from app.utils.exceptions import ConflictError, ForbiddenError, NotFoundError, ValidationAppError
from app.utils.objectid import parse_object_id
from app.utils.security import hash_password


class EmployeeService:
    def __init__(self, db: Database) -> None:
        self.db = db
        self.user_repo = UserRepository(db)
        self.leave_type_repo = LeaveTypeRepository(db)
        self.balance_repo = LeaveBalanceRepository(db)

    def _validate_manager(self, manager_id_str: str | None, self_id=None):
        if not manager_id_str:
            return None
        mgr_oid = parse_object_id(manager_id_str, "manager_id")
        if self_id is not None and mgr_oid == self_id:
            raise ValidationAppError("An employee cannot be assigned as their own manager.")
        manager = self.user_repo.find_by_id(mgr_oid)
        if not manager:
            raise NotFoundError("Assigned manager not found.")
        if manager["role"] not in (UserRole.MANAGER.value, UserRole.HR.value):
            raise ValidationAppError("Assigned manager must have MANAGER or HR role.")
        if not manager.get("is_active", True):
            raise ValidationAppError("Cannot assign an inactive manager.")
        return mgr_oid

    def create_employee(self, payload: EmployeeCreate) -> dict[str, Any]:
        email = payload.email.strip().lower()
        if self.user_repo.find_by_email(email):
            raise ConflictError("An employee with this email already exists.")
        if self.user_repo.find_by_employee_code(payload.employee_code):
            raise ConflictError("An employee with this employee code already exists.")

        mgr_oid = self._validate_manager(payload.manager_id)
        year = today_utc().year
        active_leave_types = self.leave_type_repo.list_all(active_only=True)

        doc = {
            "employee_code": payload.employee_code,
            "full_name": payload.full_name,
            "email": email,
            "password_hash": hash_password(payload.password),
            "role": payload.role.value,
            "department": payload.department,
            "designation": payload.designation,
            "manager_id": mgr_oid,
            "is_active": True,
        }

        try:
            with run_in_transaction(self.db) as session:
                created = self.user_repo.create(doc, session=session)
                for lt in active_leave_types:
                    self.balance_repo.upsert_allocation(
                        employee_id=created["_id"],
                        leave_type_id=lt["_id"],
                        year=year,
                        allocated_days=int(lt["annual_allowance"]),
                        session=session,
                    )
        except DuplicateKeyError as exc:
            raise ConflictError("Employee email or employee code already exists.") from exc

        manager_map = self.user_repo.find_many_by_ids([mgr_oid]) if mgr_oid else {}
        return serialize_user(created, manager_map)

    def update_employee(self, employee_id_str: str, payload: EmployeeUpdate, current_user: dict[str, Any]) -> dict[str, Any]:
        emp_oid = parse_object_id(employee_id_str, "employee_id")
        existing = self.user_repo.find_by_id(emp_oid)
        if not existing:
            raise NotFoundError("Employee not found.")

        updates: dict[str, Any] = {}
        data = payload.model_dump(exclude_unset=True)

        if "is_active" in data and data["is_active"] is False and emp_oid == current_user["_id"]:
            raise ValidationAppError("You cannot deactivate your own HR account.")

        if "manager_id" in data:
            updates["manager_id"] = self._validate_manager(data["manager_id"], self_id=emp_oid)

        for field in ("full_name", "department", "designation", "is_active"):
            if field in data and data[field] is not None:
                updates[field] = data[field]

        if "role" in data and data["role"] is not None:
            updates["role"] = data["role"].value if hasattr(data["role"], "value") else data["role"]

        if "password" in data and data["password"]:
            updates["password_hash"] = hash_password(data["password"])

        if not updates:
            manager_map = self.user_repo.find_many_by_ids([existing["manager_id"]]) if existing.get("manager_id") else {}
            return serialize_user(existing, manager_map)

        updated = self.user_repo.update(emp_oid, updates)
        if not updated:
            raise NotFoundError("Employee not found.")
        manager_map = self.user_repo.find_many_by_ids([updated["manager_id"]]) if updated.get("manager_id") else {}
        return serialize_user(updated, manager_map)

    def get_employee(self, employee_id_str: str, current_user: dict[str, Any]) -> dict[str, Any]:
        emp_oid = parse_object_id(employee_id_str, "employee_id")
        employee = self.user_repo.find_by_id(emp_oid)
        if not employee:
            raise NotFoundError("Employee not found.")

        role = current_user["role"]
        if role == UserRole.EMPLOYEE.value and emp_oid != current_user["_id"]:
            raise ForbiddenError("You are not authorized to view this employee profile.")
        if (
            role == UserRole.MANAGER.value
            and emp_oid != current_user["_id"]
            and employee.get("manager_id") != current_user["_id"]
        ):
            raise ForbiddenError("Managers can only view profiles of their direct reports.")

        manager_map = self.user_repo.find_many_by_ids([employee["manager_id"]]) if employee.get("manager_id") else {}
        return serialize_user(employee, manager_map)

    def list_employees(
        self,
        current_user: dict[str, Any],
        *,
        search: str | None = None,
        role: str | None = None,
        department: str | None = None,
        is_active: bool | None = None,
        page: int = 1,
        limit: int = 20,
    ) -> dict[str, Any]:
        user_role = current_user["role"]
        manager_filter = None

        if user_role == UserRole.MANAGER.value:
            manager_filter = current_user["_id"]
        elif user_role != UserRole.HR.value:
            raise ForbiddenError("Only Managers or HR administrators can list employees.")

        role_filter = role.upper() if role else None
        items, total = self.user_repo.list_all(
            search=search,
            role=role_filter,
            department=department,
            manager_id=manager_filter,
            is_active=is_active,
            page=page,
            limit=limit,
        )
        manager_ids = [doc["manager_id"] for doc in items if doc.get("manager_id")]
        manager_map = self.user_repo.find_many_by_ids(manager_ids)
        serialized = [serialize_user(doc, manager_map) for doc in items]
        pages = max(1, math.ceil(total / limit)) if total else 1
        return {
            "items": serialized,
            "total": total,
            "page": page,
            "limit": limit,
            "pages": pages,
        }
