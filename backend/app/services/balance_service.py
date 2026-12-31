"""Leave balance queries and HR allocation logic."""
from typing import Any

from pymongo.database import Database

from app.database import run_in_transaction
from app.models.constants import UserRole
from app.repositories.balance_repo import LeaveBalanceRepository
from app.repositories.leave_type_repo import LeaveTypeRepository
from app.repositories.user_repo import UserRepository
from app.schemas.balance import BalanceAllocationRequest
from app.services.serializers import serialize_balance
from app.utils.dates import today_utc
from app.utils.exceptions import ForbiddenError, NotFoundError, ValidationAppError
from app.utils.objectid import parse_object_id


class LeaveBalanceService:
    def __init__(self, db: Database) -> None:
        self.db = db
        self.balance_repo = LeaveBalanceRepository(db)
        self.leave_type_repo = LeaveTypeRepository(db)
        self.user_repo = UserRepository(db)

    def _enrich_balances(self, docs: list[dict[str, Any]]) -> list[dict[str, Any]]:
        emp_ids = [d["employee_id"] for d in docs]
        lt_ids = [d["leave_type_id"] for d in docs]
        user_map = self.user_repo.find_many_by_ids(emp_ids)
        lt_map = self.leave_type_repo.find_many_by_ids(lt_ids)
        serialized = [serialize_balance(d, user_map=user_map, leave_type_map=lt_map) for d in docs]
        serialized.sort(key=lambda item: (item["leave_type_name"] or "").lower())
        return serialized

    def get_balances_for_employee(
        self,
        employee_id_str: str,
        current_user: dict[str, Any],
        year: int | None = None,
    ) -> list[dict[str, Any]]:
        emp_oid = parse_object_id(employee_id_str, "employee_id")
        target_year = year or today_utc().year

        employee = self.user_repo.find_by_id(emp_oid)
        if not employee:
            raise NotFoundError("Employee not found.")

        role = current_user["role"]
        if role == UserRole.EMPLOYEE.value and emp_oid != current_user["_id"]:
            raise ForbiddenError("You can only view your own leave balances.")
        if (
            role == UserRole.MANAGER.value
            and emp_oid != current_user["_id"]
            and employee.get("manager_id") != current_user["_id"]
        ):
            raise ForbiddenError("Managers can only view leave balances of their direct reports.")

        docs = self.balance_repo.list_for_employee(emp_oid, target_year)
        return self._enrich_balances(docs)

    def get_my_balances(self, current_user: dict[str, Any], year: int | None = None) -> list[dict[str, Any]]:
        target_year = year or today_utc().year
        docs = self.balance_repo.list_for_employee(current_user["_id"], target_year)
        return self._enrich_balances(docs)

    def allocate_balances(self, employee_id_str: str, payload: BalanceAllocationRequest) -> list[dict[str, Any]]:
        emp_oid = parse_object_id(employee_id_str, "employee_id")
        employee = self.user_repo.find_by_id(emp_oid)
        if not employee:
            raise NotFoundError("Employee not found.")

        updated_docs: list[dict[str, Any]] = []
        with run_in_transaction(self.db) as session:
            for item in payload.allocations:
                lt_oid = parse_object_id(item.leave_type_id, "leave_type_id")
                leave_type = self.leave_type_repo.find_by_id(lt_oid, session=session)
                if not leave_type:
                    raise NotFoundError(f"Leave type '{item.leave_type_id}' not found.")

                existing = self.balance_repo.find_one(emp_oid, lt_oid, item.year, session=session)
                used_days = int(existing.get("used_days", 0)) if existing else 0

                if item.allocated_days < used_days:
                    raise ValidationAppError(
                        f"Cannot set {leave_type['name']} allocation ({item.allocated_days} days) "
                        f"below already used days ({used_days} days) for {item.year}."
                    )

                updated = self.balance_repo.upsert_allocation(
                    employee_id=emp_oid,
                    leave_type_id=lt_oid,
                    year=item.year,
                    allocated_days=item.allocated_days,
                    session=session,
                )
                updated_docs.append(updated)

        return self._enrich_balances(updated_docs)
