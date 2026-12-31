"""Idempotent development seed script for LeaveFlow (MongoDB).

Seeds:
  - 1 HR Administrator
  - 2 Managers
  - 6 Employees
  - 3 Default Leave Types (Casual, Sick, Earned)
  - Consistent leave balances and sample leave requests (PENDING, APPROVED, REJECTED, CANCELLED)

Safety:
  Refuses to execute when ENVIRONMENT=production.
"""
from datetime import date, timedelta
import sys

from app.config import get_settings
from app.database import mongo_manager
from app.models.constants import DEFAULT_LEAVE_TYPES, LeaveStatus, UserRole
from app.repositories.balance_repo import LeaveBalanceRepository
from app.repositories.leave_repo import LeaveRequestRepository
from app.repositories.leave_type_repo import LeaveTypeRepository
from app.repositories.user_repo import UserRepository
from app.utils.dates import calculate_working_days, today_utc, utc_now
from app.utils.security import hash_password

DEMO_PASSWORD = "LeaveFlow@123"


def next_weekday(start: date) -> date:
    d = start
    while d.weekday() >= 5:
        d += timedelta(days=1)
    return d


def build_weekday_range_in_year(year: int, month: int, day: int, working_days: int) -> tuple[date, date]:
    start = next_weekday(date(year, month, day))
    if start.year != year:
        start = date(year, 12, 28)
        while start.weekday() >= 5:
            start -= timedelta(days=1)
    end = start
    count = 1
    while count < working_days:
        candidate = end + timedelta(days=1)
        if candidate.year != year:
            break
        end = candidate
        if end.weekday() < 5:
            count += 1
    return start, end


def seed() -> None:
    settings = get_settings()
    if settings.is_production:
        print("ABORTED: Demo data seeding is disabled in production environment.")
        sys.exit(1)

    if not settings.mongodb_uri:
        print("ERROR: MONGODB_URI is not set. Configure backend/.env before running seed.py.")
        sys.exit(1)

    db = mongo_manager.connect()
    user_repo = UserRepository(db)
    lt_repo = LeaveTypeRepository(db)
    balance_repo = LeaveBalanceRepository(db)
    leave_repo = LeaveRequestRepository(db)

    year = today_utc().year
    today = today_utc()

    # 1. Seed Leave Types (3 default types)
    leave_types_by_name = {}
    for spec in DEFAULT_LEAVE_TYPES:
        existing = lt_repo.find_by_name(spec["name"])
        if existing:
            leave_types_by_name[spec["name"]] = existing
        else:
            created = lt_repo.create({**spec, "is_active": True})
            leave_types_by_name[spec["name"]] = created

    # 2. Helper for idempotent user upsert
    def ensure_user(code, full_name, email, role, dept, designation, manager_doc=None):
        existing = user_repo.find_by_email(email)
        if existing:
            return existing
        return user_repo.create(
            {
                "employee_code": code,
                "full_name": full_name,
                "email": email,
                "password_hash": hash_password(DEMO_PASSWORD),
                "role": role.value,
                "department": dept,
                "designation": designation,
                "manager_id": manager_doc["_id"] if manager_doc else None,
                "is_active": True,
            }
        )

    # 1 HR Admin
    hr = ensure_user(
        "LF-1001", "Elena Vance", "hr@leaveflow.com",
        UserRole.HR, "Human Resources", "HR Director",
    )

    # 2 Managers
    mgr_eng = ensure_user(
        "LF-1002", "Marcus Chen", "manager@leaveflow.com",
        UserRole.MANAGER, "Engineering", "Engineering Manager", manager_doc=hr,
    )
    mgr_prod = ensure_user(
        "LF-1003", "Priya Nair", "priya.nair@leaveflow.com",
        UserRole.MANAGER, "Product", "Head of Product", manager_doc=hr,
    )

    # 6 Employees (4 under Engineering, 2 under Product)
    emp_aarav = ensure_user(
        "LF-1004", "Aarav Mehta", "employee@leaveflow.com",
        UserRole.EMPLOYEE, "Engineering", "Software Engineer", manager_doc=mgr_eng,
    )
    emp_sofia = ensure_user(
        "LF-1005", "Sofia Rodriguez", "sofia.rodriguez@leaveflow.com",
        UserRole.EMPLOYEE, "Engineering", "Frontend Developer", manager_doc=mgr_eng,
    )
    emp_daniel = ensure_user(
        "LF-1006", "Daniel Okafor", "daniel.okafor@leaveflow.com",
        UserRole.EMPLOYEE, "Engineering", "Backend Engineer", manager_doc=mgr_eng,
    )
    emp_kiran = ensure_user(
        "LF-1007", "Kiran Rao", "kiran.rao@leaveflow.com",
        UserRole.EMPLOYEE, "Engineering", "QA Engineer", manager_doc=mgr_eng,
    )
    emp_hannah = ensure_user(
        "LF-1008", "Hannah Kim", "hannah.kim@leaveflow.com",
        UserRole.EMPLOYEE, "Product", "Product Designer", manager_doc=mgr_prod,
    )
    emp_lucas = ensure_user(
        "LF-1009", "Lucas Patel", "lucas.patel@leaveflow.com",
        UserRole.EMPLOYEE, "Product", "Product Analyst", manager_doc=mgr_prod,
    )

    all_users = [hr, mgr_eng, mgr_prod, emp_aarav, emp_sofia, emp_daniel, emp_kiran, emp_hannah, emp_lucas]

    # 3. Initialize balances for current year (idempotent)
    for user in all_users:
        for lt in leave_types_by_name.values():
            existing_bal = balance_repo.find_one(user["_id"], lt["_id"], year)
            if not existing_bal:
                balance_repo.upsert_allocation(
                    employee_id=user["_id"],
                    leave_type_id=lt["_id"],
                    year=year,
                    allocated_days=int(lt["annual_allowance"]),
                )

    # 4. Sample Leave Requests (only create if collection is empty to stay strictly idempotent)
    if db.leave_requests.count_documents({}) > 0:
        print("Leave requests already exist — skipped sample request seeding.")
    else:
        casual = leave_types_by_name["Casual Leave"]
        sick = leave_types_by_name["Sick Leave"]
        earned = leave_types_by_name["Earned Leave"]

        # Historical & active ranges inside the current calendar year
        r1 = build_weekday_range_in_year(year, 3, 9, 4)
        r2 = build_weekday_range_in_year(year, 5, 11, 2)
        r3 = build_weekday_range_in_year(year, 8, 17, 2)
        r4 = build_weekday_range_in_year(year, 11, 9, 3)

        r5 = build_weekday_range_in_year(year, 4, 6, 3)
        r6 = build_weekday_range_in_year(year, 12, 14, 2)

        r7 = build_weekday_range_in_year(year, 6, 8, 2)
        r8 = build_weekday_range_in_year(year, 12, 21, 3)

        r9 = build_weekday_range_in_year(year, 7, 6, 4)
        r10 = build_weekday_range_in_year(year, 9, 14, 1)

        r11 = build_weekday_range_in_year(year, 10, 12, 3)
        r12 = build_weekday_range_in_year(year, 12, 17, 2)

        # One request covering today (or last Friday if weekend) so "On Leave Today" displays live data
        active_day = today if today.weekday() < 5 else today - timedelta(days=today.weekday() - 4)

        sample_specs = [
            # Aarav (primary demo employee)
            (emp_aarav, earned, r1[0], r1[1], "Family spring vacation and rest.", LeaveStatus.APPROVED, mgr_eng, "Approved. Enjoy your vacation!"),
            (emp_aarav, sick, r2[0], r2[1], "Dental appointment and recovery.", LeaveStatus.APPROVED, mgr_eng, "Take care and recover well."),
            (emp_aarav, casual, r3[0], r3[1], "Attending cousin's wedding ceremony.", LeaveStatus.REJECTED, mgr_eng, "Release freeze week; please coordinate alternate dates."),
            (emp_aarav, earned, r4[0], r4[1], "Planned long weekend recharge trip.", LeaveStatus.PENDING, None, None),
            # Sofia (Eng)
            (emp_sofia, earned, r5[0], r5[1], "Visiting hometown for family event.", LeaveStatus.APPROVED, mgr_eng, "Approved, handoff notes look good."),
            (emp_sofia, casual, r6[0], r6[1], "Relocation and apartment setup errands.", LeaveStatus.PENDING, None, None),
            # Daniel (Eng)
            (emp_daniel, sick, r7[0], r7[1], "Seasonal flu recovery as advised by doctor.", LeaveStatus.APPROVED, mgr_eng, "Hope you feel better soon."),
            (emp_daniel, earned, r8[0], r8[1], "Year-end travel with parents.", LeaveStatus.PENDING, None, None),
            # Kiran (Eng) — active leave today
            (emp_kiran, sick, active_day, active_day, "Medical checkup and rest day.", LeaveStatus.APPROVED, mgr_eng, "Approved. Get well soon."),
            # Hannah (Product)
            (emp_hannah, earned, r9[0], r9[1], "National park trip with friends.", LeaveStatus.APPROVED, mgr_prod, "Have a wonderful trip!"),
            (emp_hannah, casual, r10[0], r10[1], "Bank and documentation work.", LeaveStatus.CANCELLED, None, None),
            # Lucas (Product)
            (emp_lucas, casual, r11[0], r11[1], "Home renovation supervision.", LeaveStatus.APPROVED, mgr_prod, "Approved."),
            (emp_lucas, earned, r12[0], r12[1], "Personal family celebration.", LeaveStatus.PENDING, None, None),
            # Manager Marcus (reviewed by HR)
            (mgr_eng, casual, build_weekday_range_in_year(year, 10, 26, 2)[0], build_weekday_range_in_year(year, 10, 26, 2)[1], "Personal commitment.", LeaveStatus.PENDING, None, None),
        ]

        now = utc_now()
        for emp, lt, s_date, e_date, reason, status, reviewer, remarks in sample_specs:
            total_days = calculate_working_days(s_date, e_date)
            if total_days <= 0 or s_date.year != year or e_date.year != year:
                continue
            doc = {
                "employee_id": emp["_id"],
                "manager_id": emp.get("manager_id"),
                "leave_type_id": lt["_id"],
                "start_date": s_date.isoformat(),
                "end_date": e_date.isoformat(),
                "total_days": total_days,
                "reason": reason,
                "status": status.value,
                "reviewer_id": reviewer["_id"] if reviewer else None,
                "reviewer_remarks": remarks,
                "reviewed_at": now if reviewer else None,
                "created_at": now,
                "updated_at": now,
            }
            db.leave_requests.insert_one(doc)

        # Recompute used_days strictly from APPROVED requests to guarantee consistency
        for balance in db.leave_balances.find({"year": year}):
            approved_reqs = db.leave_requests.find(
                {
                    "employee_id": balance["employee_id"],
                    "leave_type_id": balance["leave_type_id"],
                    "status": LeaveStatus.APPROVED.value,
                    "start_date": {"$regex": f"^{year}-"},
                }
            )
            used_days = sum(int(req["total_days"]) for req in approved_reqs)
            db.leave_balances.update_one(
                {"_id": balance["_id"]},
                {"$set": {"used_days": used_days, "updated_at": utc_now()}},
            )

    print("LeaveFlow MongoDB seed completed successfully!")
    print(f"  Database: {settings.database_name}")
    print(f"  Users: {db.users.count_documents({})} | Leave Types: {db.leave_types.count_documents({})} | Requests: {db.leave_requests.count_documents({})}")
    print("  Demo Credentials (Development Only):")
    print(f"    HR Admin:  hr@leaveflow.com       / {DEMO_PASSWORD}")
    print(f"    Manager:   manager@leaveflow.com  / {DEMO_PASSWORD}")
    print(f"    Employee:  employee@leaveflow.com / {DEMO_PASSWORD}")
    mongo_manager.disconnect()


if __name__ == "__main__":
    seed()
