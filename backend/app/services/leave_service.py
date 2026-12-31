"""Leave request submission, approval, rejection, cancellation, and query logic."""
import math
from typing import Any

from bson import ObjectId
from pymongo.database import Database

from app.database import run_in_transaction
from app.models.constants import LeaveStatus, UserRole
from app.repositories.balance_repo import LeaveBalanceRepository
from app.repositories.leave_repo import LeaveRequestRepository
from app.repositories.leave_type_repo import LeaveTypeRepository
from app.repositories.user_repo import UserRepository
from app.schemas.leave_request import LeaveApproveRequest, LeaveCreate, LeaveRejectRequest
from app.services.serializers import serialize_leave_request
from app.utils.dates import calculate_working_days, today_utc
from app.utils.exceptions import ConflictError, ForbiddenError, NotFoundError, ValidationAppError
from app.utils.objectid import parse_object_id


class LeaveService:
    def __init__(self, db: Database) -> None:
        self.db = db
        self.leave_repo = LeaveRequestRepository(db)
        self.balance_repo = LeaveBalanceRepository(db)
        self.leave_type_repo = LeaveTypeRepository(db)
        self.user_repo = UserRepository(db)

    def _enrich_requests(self, docs: list[dict[str, Any]]) -> list[dict[str, Any]]:
        if not docs:
            return []
        user_ids: list[ObjectId] = []
        lt_ids: list[ObjectId] = []
        for doc in docs:
            user_ids.append(doc["employee_id"])
            if doc.get("manager_id"):
                user_ids.append(doc["manager_id"])
            if doc.get("reviewer_id"):
                user_ids.append(doc["reviewer_id"])
            lt_ids.append(doc["leave_type_id"])
        user_map = self.user_repo.find_many_by_ids(user_ids)
        lt_map = self.leave_type_repo.find_many_by_ids(lt_ids)
        return [serialize_leave_request(doc, user_map=user_map, leave_type_map=lt_map) for doc in docs]

    def _enrich_one(self, doc: dict[str, Any]) -> dict[str, Any]:
        return self._enrich_requests([doc])[0]

    def submit_leave(self, current_user: dict[str, Any], payload: LeaveCreate) -> dict[str, Any]:
        if not current_user.get("is_active", True):
            raise ForbiddenError("Inactive employee accounts cannot submit leave requests.")

        start = payload.start_date
        end = payload.end_date
        today = today_utc()

        # Rule 1: Start date cannot be after end date
        if start > end:
            raise ValidationAppError("Start date cannot be after end date.")

        # Rule 2: Leave dates cannot be in the past
        if start < today:
            raise ValidationAppError("Leave start date cannot be in the past.")

        # Rule 15: Prevent cross-calendar-year requests in MVP
        if start.year != end.year:
            raise ValidationAppError(
                "Cross-calendar-year leave requests are not supported in this version. "
                "Please submit separate requests for each calendar year."
            )

        # Rule 3 & 4: Working-day calculation (excludes Sat & Sun; rejects zero working days)
        total_days = calculate_working_days(start, end)
        if total_days <= 0:
            raise ValidationAppError(
                "Selected date range contains zero working days (weekends only). "
                "Please select at least one weekday."
            )

        lt_oid = parse_object_id(payload.leave_type_id, "leave_type_id")
        leave_type = self.leave_type_repo.find_by_id(lt_oid)
        if not leave_type:
            raise NotFoundError("Leave type not found.")
        if not leave_type.get("is_active", True):
            raise ValidationAppError("Cannot submit leave for an inactive leave type.")

        start_iso = start.isoformat()
        end_iso = end.isoformat()
        emp_id = current_user["_id"]

        # Rule 5: Prevent overlapping pending or approved leave requests
        overlap = self.leave_repo.find_overlapping(emp_id, start_iso, end_iso)
        if overlap:
            raise ConflictError(
                f"Overlapping {overlap['status']} leave request exists from "
                f"{overlap['start_date']} to {overlap['end_date']}."
            )

        # Rule 6 & 7: Validate available balance WITHOUT deducting used_days
        balance = self.balance_repo.find_one(emp_id, lt_oid, start.year)
        if not balance:
            raise ValidationAppError(
                f"No {leave_type['name']} balance allocated for {start.year}. Please contact HR."
            )
        remaining = int(balance.get("allocated_days", 0)) - int(balance.get("used_days", 0))
        if total_days > remaining:
            raise ValidationAppError(
                f"Insufficient {leave_type['name']} balance for {start.year}. "
                f"Requested {total_days} working day(s), available {max(0, remaining)} day(s)."
            )

        created = self.leave_repo.create(
            {
                "employee_id": emp_id,
                "manager_id": current_user.get("manager_id"),
                "leave_type_id": lt_oid,
                "start_date": start_iso,
                "end_date": end_iso,
                "total_days": total_days,
                "reason": payload.reason,
            }
        )
        return self._enrich_one(created)

    def _assert_can_review(self, leave_doc: dict[str, Any], reviewer: dict[str, Any]) -> None:
        if leave_doc["employee_id"] == reviewer["_id"]:
            raise ForbiddenError("You cannot approve or reject your own leave request.")

        role = reviewer["role"]
        if role == UserRole.HR.value:
            return
        if role == UserRole.MANAGER.value:
            if leave_doc.get("manager_id") == reviewer["_id"]:
                return
            raise ForbiddenError(
                "Managers can only approve or reject requests from their direct reports."
            )
        raise ForbiddenError("You are not authorized to review leave requests.")

    def approve_leave(
        self,
        request_id_str: str,
        reviewer: dict[str, Any],
        payload: LeaveApproveRequest,
    ) -> dict[str, Any]:
        req_oid = parse_object_id(request_id_str, "leave_request_id")

        with run_in_transaction(self.db) as session:
            leave_doc = self.leave_repo.find_by_id(req_oid, session=session)
            if not leave_doc:
                raise NotFoundError("Leave request not found.")

            self._assert_can_review(leave_doc, reviewer)

            if leave_doc["status"] != LeaveStatus.PENDING.value:
                raise ConflictError(
                    f"Only pending requests can be approved. Current status is {leave_doc['status']}."
                )

            employee = self.user_repo.find_by_id(leave_doc["employee_id"], session=session)
            if not employee or not employee.get("is_active", True):
                raise ValidationAppError("Cannot approve leave for an inactive employee account.")

            leave_type = self.leave_type_repo.find_by_id(leave_doc["leave_type_id"], session=session)
            if not leave_type or not leave_type.get("is_active", True):
                raise ValidationAppError("Cannot approve leave for an inactive leave type.")

            # Rule 12, 16, 17: Atomic conditional status transition prevents duplicate approvals
            updated_request = self.leave_repo.conditional_transition_status(
                request_id=req_oid,
                expected_status=LeaveStatus.PENDING.value,
                new_status=LeaveStatus.APPROVED.value,
                reviewer_id=reviewer["_id"],
                reviewer_remarks=payload.reviewer_remarks or "Approved",
                session=session,
            )
            if not updated_request:
                raise ConflictError("This leave request has already been processed.")

            # Atomic balance deduction inside the same transaction
            year = int(leave_doc["start_date"][:4])
            deducted = self.balance_repo.atomic_deduct(
                employee_id=leave_doc["employee_id"],
                leave_type_id=leave_doc["leave_type_id"],
                year=year,
                days_to_deduct=int(leave_doc["total_days"]),
                session=session,
            )
            if not deducted:
                # Raising inside transaction automatically aborts/rolls back the status change
                raise ValidationAppError(
                    f"Insufficient {leave_type['name']} balance to approve this "
                    f"{leave_doc['total_days']}-day request."
                )

        return self._enrich_one(updated_request)

    def reject_leave(
        self,
        request_id_str: str,
        reviewer: dict[str, Any],
        payload: LeaveRejectRequest,
    ) -> dict[str, Any]:
        req_oid = parse_object_id(request_id_str, "leave_request_id")

        with run_in_transaction(self.db) as session:
            leave_doc = self.leave_repo.find_by_id(req_oid, session=session)
            if not leave_doc:
                raise NotFoundError("Leave request not found.")

            self._assert_can_review(leave_doc, reviewer)

            if leave_doc["status"] != LeaveStatus.PENDING.value:
                raise ConflictError(
                    f"Only pending requests can be rejected. Current status is {leave_doc['status']}."
                )

            updated_request = self.leave_repo.conditional_transition_status(
                request_id=req_oid,
                expected_status=LeaveStatus.PENDING.value,
                new_status=LeaveStatus.REJECTED.value,
                reviewer_id=reviewer["_id"],
                reviewer_remarks=payload.reviewer_remarks,
                session=session,
            )
            if not updated_request:
                raise ConflictError("This leave request has already been processed.")

        return self._enrich_one(updated_request)

    def cancel_leave(self, request_id_str: str, current_user: dict[str, Any]) -> dict[str, Any]:
        req_oid = parse_object_id(request_id_str, "leave_request_id")

        leave_doc = self.leave_repo.find_by_id(req_oid)
        if not leave_doc:
            raise NotFoundError("Leave request not found.")

        # Rule 10: Employees can cancel only their own pending requests
        if leave_doc["employee_id"] != current_user["_id"]:
            raise ForbiddenError("You can only cancel your own leave requests.")

        if leave_doc["status"] != LeaveStatus.PENDING.value:
            raise ConflictError(
                f"Only pending requests can be cancelled. Current status is {leave_doc['status']}."
            )

        updated = self.leave_repo.conditional_transition_status(
            request_id=req_oid,
            expected_status=LeaveStatus.PENDING.value,
            new_status=LeaveStatus.CANCELLED.value,
        )
        if not updated:
            raise ConflictError("This leave request has already been processed.")

        return self._enrich_one(updated)

    def get_leave_by_id(self, request_id_str: str, current_user: dict[str, Any]) -> dict[str, Any]:
        req_oid = parse_object_id(request_id_str, "leave_request_id")
        doc = self.leave_repo.find_by_id(req_oid)
        if not doc:
            raise NotFoundError("Leave request not found.")

        role = current_user["role"]
        uid = current_user["_id"]
        if role == UserRole.EMPLOYEE.value and doc["employee_id"] != uid:
            raise ForbiddenError("You are not authorized to view this leave request.")
        if role == UserRole.MANAGER.value and doc["employee_id"] != uid and doc.get("manager_id") != uid:
            raise ForbiddenError("Managers can only view their own or direct reports' leave requests.")

        return self._enrich_one(doc)

    def list_my_leaves(
        self,
        current_user: dict[str, Any],
        *,
        status: str | None = None,
        leave_type_id: str | None = None,
        page: int = 1,
        limit: int = 20,
    ) -> dict[str, Any]:
        lt_oid = parse_object_id(leave_type_id, "leave_type_id") if leave_type_id else None
        status_val = status.upper() if status else None
        items, total = self.leave_repo.list_requests(
            employee_id=current_user["_id"],
            status=status_val,
            leave_type_id=lt_oid,
            page=page,
            limit=limit,
        )
        return self._paginate(items, total, page, limit)

    def list_team_leaves(
        self,
        current_user: dict[str, Any],
        *,
        employee_id: str | None = None,
        status: str | None = None,
        leave_type_id: str | None = None,
        page: int = 1,
        limit: int = 20,
    ) -> dict[str, Any]:
        if current_user["role"] not in (UserRole.MANAGER.value, UserRole.HR.value):
            raise ForbiddenError("Only Managers or HR administrators can view team requests.")

        emp_oid = parse_object_id(employee_id, "employee_id") if employee_id else None
        lt_oid = parse_object_id(leave_type_id, "leave_type_id") if leave_type_id else None
        status_val = status.upper() if status else None

        manager_scope = current_user["_id"] if current_user["role"] == UserRole.MANAGER.value else None
        if emp_oid and manager_scope:
            target = self.user_repo.find_by_id(emp_oid)
            if not target or target.get("manager_id") != manager_scope:
                raise ForbiddenError("Selected employee is not in your assigned team.")

        items, total = self.leave_repo.list_requests(
            employee_id=emp_oid,
            manager_id=manager_scope,
            status=status_val,
            leave_type_id=lt_oid,
            page=page,
            limit=limit,
        )
        return self._paginate(items, total, page, limit)

    def list_all_leaves(
        self,
        *,
        employee_id: str | None = None,
        status: str | None = None,
        leave_type_id: str | None = None,
        page: int = 1,
        limit: int = 20,
    ) -> dict[str, Any]:
        emp_oid = parse_object_id(employee_id, "employee_id") if employee_id else None
        lt_oid = parse_object_id(leave_type_id, "leave_type_id") if leave_type_id else None
        status_val = status.upper() if status else None

        items, total = self.leave_repo.list_requests(
            employee_id=emp_oid,
            status=status_val,
            leave_type_id=lt_oid,
            page=page,
            limit=limit,
        )
        return self._paginate(items, total, page, limit)

    def _paginate(self, items: list[dict[str, Any]], total: int, page: int, limit: int) -> dict[str, Any]:
        pages = max(1, math.ceil(total / limit)) if total else 1
        return {
            "items": self._enrich_requests(items),
            "total": total,
            "page": page,
            "limit": limit,
            "pages": pages,
        }
