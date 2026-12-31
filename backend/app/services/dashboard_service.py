"""Role-specific dashboard statistics backed by live MongoDB aggregations."""
from typing import Any

from pymongo.database import Database

from app.models.constants import LeaveStatus
from app.repositories.balance_repo import LeaveBalanceRepository
from app.repositories.leave_repo import LeaveRequestRepository
from app.repositories.leave_type_repo import LeaveTypeRepository
from app.repositories.user_repo import UserRepository
from app.services.balance_service import LeaveBalanceService
from app.services.leave_service import LeaveService
from app.utils.dates import today_utc


class DashboardService:
    def __init__(self, db: Database) -> None:
        self.user_repo = UserRepository(db)
        self.leave_repo = LeaveRequestRepository(db)
        self.balance_repo = LeaveBalanceRepository(db)
        self.leave_type_repo = LeaveTypeRepository(db)
        self.balance_service = LeaveBalanceService(db)
        self.leave_service = LeaveService(db)

    def employee_dashboard(self, current_user: dict[str, Any]) -> dict[str, Any]:
        year = today_utc().year
        balances = self.balance_service.get_my_balances(current_user, year=year)

        total_allocated = sum(b["allocated_days"] for b in balances)
        total_used = sum(b["used_days"] for b in balances)
        total_available = sum(b["remaining_days"] for b in balances)

        status_counts = self.leave_repo.count_by_status({"employee_id": current_user["_id"]})
        recent_docs, _ = self.leave_repo.list_requests(
            employee_id=current_user["_id"], page=1, limit=6
        )

        return {
            "year": year,
            "total_available_days": total_available,
            "total_allocated_days": total_allocated,
            "total_used_days": total_used,
            "approved_requests": status_counts.get(LeaveStatus.APPROVED.value, 0),
            "pending_requests": status_counts.get(LeaveStatus.PENDING.value, 0),
            "rejected_requests": status_counts.get(LeaveStatus.REJECTED.value, 0),
            "cancelled_requests": status_counts.get(LeaveStatus.CANCELLED.value, 0),
            "balances": balances,
            "recent_requests": self.leave_service._enrich_requests(recent_docs),
        }

    def manager_dashboard(self, current_user: dict[str, Any]) -> dict[str, Any]:
        today_iso = today_utc().isoformat()
        mgr_id = current_user["_id"]

        team_members = self.user_repo.list_direct_reports(mgr_id)
        status_counts = self.leave_repo.count_by_status({"manager_id": mgr_id})
        on_leave_today = self.leave_repo.count_on_leave_on_date(today_iso, {"manager_id": mgr_id})
        recent_docs, _ = self.leave_repo.list_requests(manager_id=mgr_id, page=1, limit=8)

        pending = status_counts.get(LeaveStatus.PENDING.value, 0)
        approved = status_counts.get(LeaveStatus.APPROVED.value, 0)
        rejected = status_counts.get(LeaveStatus.REJECTED.value, 0)
        cancelled = status_counts.get(LeaveStatus.CANCELLED.value, 0)

        return {
            "total_team_members": len(team_members),
            "pending_approvals": pending,
            "approved_requests": approved,
            "rejected_requests": rejected,
            "on_leave_today": on_leave_today,
            "status_breakdown": [
                {"name": "Pending", "value": pending},
                {"name": "Approved", "value": approved},
                {"name": "Rejected", "value": rejected},
                {"name": "Cancelled", "value": cancelled},
            ],
            "recent_team_activity": self.leave_service._enrich_requests(recent_docs),
        }

    def hr_dashboard(self) -> dict[str, Any]:
        today = today_utc()
        year = today.year
        today_iso = today.isoformat()

        total_employees = self.user_repo.count_all()
        active_employees = self.user_repo.count_all({"is_active": True})
        status_counts = self.leave_repo.count_by_status()
        total_requests = sum(status_counts.values())
        on_leave_today = self.leave_repo.count_on_leave_on_date(today_iso)

        # Utilisation by leave type
        leave_types = self.leave_type_repo.list_all(active_only=False)
        raw_util = {
            row["_id"]: row for row in self.balance_repo.utilisation_by_type(year)
        }
        utilisation_by_type = []
        for lt in leave_types:
            stats = raw_util.get(lt["_id"], {"allocated_days": 0, "used_days": 0})
            allocated = int(stats.get("allocated_days", 0))
            used = int(stats.get("used_days", 0))
            utilisation_by_type.append(
                {
                    "leave_type_id": str(lt["_id"]),
                    "name": lt["name"],
                    "allocated_days": allocated,
                    "used_days": used,
                    "remaining_days": max(0, allocated - used),
                }
            )

        dept_rows = self.user_repo.department_headcount()
        department_headcount = [{"name": row["_id"], "value": row["count"]} for row in dept_rows]

        recent_docs, _ = self.leave_repo.list_requests(page=1, limit=8)

        return {
            "year": year,
            "total_employees": total_employees,
            "active_employees": active_employees,
            "total_leave_requests": total_requests,
            "pending_requests": status_counts.get(LeaveStatus.PENDING.value, 0),
            "approved_requests": status_counts.get(LeaveStatus.APPROVED.value, 0),
            "rejected_requests": status_counts.get(LeaveStatus.REJECTED.value, 0),
            "on_leave_today": on_leave_today,
            "utilisation_by_type": utilisation_by_type,
            "status_distribution": [
                {"name": "Pending", "value": status_counts.get(LeaveStatus.PENDING.value, 0)},
                {"name": "Approved", "value": status_counts.get(LeaveStatus.APPROVED.value, 0)},
                {"name": "Rejected", "value": status_counts.get(LeaveStatus.REJECTED.value, 0)},
                {"name": "Cancelled", "value": status_counts.get(LeaveStatus.CANCELLED.value, 0)},
            ],
            "department_headcount": department_headcount,
            "recent_requests": self.leave_service._enrich_requests(recent_docs),
        }
