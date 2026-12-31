"""End-to-end integration tests against an isolated MongoDB database."""
from datetime import date, timedelta

from fastapi.testclient import TestClient
import pytest

from app.dependencies.auth import get_db
from app.main import app
from app.models.constants import UserRole
from app.repositories.balance_repo import LeaveBalanceRepository
from app.repositories.leave_type_repo import LeaveTypeRepository
from app.repositories.user_repo import UserRepository
from app.utils.security import hash_password

PASSWORD = "TestPassword@123"


def next_monday_after(ref: date) -> date:
    days_ahead = (7 - ref.weekday()) % 7
    if days_ahead == 0:
        days_ahead = 7
    return ref + timedelta(days=days_ahead)


@pytest.fixture
def api_env(test_db):
    # Clean collections inside the isolated temp DB before each test
    for name in ("users", "leave_types", "leave_balances", "leave_requests"):
        test_db[name].delete_many({})

    app.dependency_overrides[get_db] = lambda: test_db
    client = TestClient(app)

    # Create future dates in the same calendar year safely
    today = date.today()
    # Pick a Monday at least 1 day in the future; if late Dec, jump to next year
    base_mon = next_monday_after(today)
    if (base_mon + timedelta(days=45)).year != base_mon.year:
        base_mon = next_monday_after(date(today.year + 1, 1, 5))
    year = base_mon.year

    user_repo = UserRepository(test_db)
    lt_repo = LeaveTypeRepository(test_db)
    bal_repo = LeaveBalanceRepository(test_db)

    hr = user_repo.create({
        "employee_code": "TH-001", "full_name": "HR Admin", "email": "hr@test.local",
        "password_hash": hash_password(PASSWORD), "role": UserRole.HR.value,
        "department": "HR", "designation": "Director", "manager_id": None,
    })
    mgr1 = user_repo.create({
        "employee_code": "TM-001", "full_name": "Manager One", "email": "mgr1@test.local",
        "password_hash": hash_password(PASSWORD), "role": UserRole.MANAGER.value,
        "department": "Engineering", "designation": "Eng Manager", "manager_id": hr["_id"],
    })
    mgr2 = user_repo.create({
        "employee_code": "TM-002", "full_name": "Manager Two", "email": "mgr2@test.local",
        "password_hash": hash_password(PASSWORD), "role": UserRole.MANAGER.value,
        "department": "Product", "designation": "Prod Manager", "manager_id": hr["_id"],
    })
    emp1 = user_repo.create({
        "employee_code": "TE-001", "full_name": "Employee One", "email": "emp1@test.local",
        "password_hash": hash_password(PASSWORD), "role": UserRole.EMPLOYEE.value,
        "department": "Engineering", "designation": "Engineer", "manager_id": mgr1["_id"],
    })
    emp2 = user_repo.create({
        "employee_code": "TE-002", "full_name": "Employee Two", "email": "emp2@test.local",
        "password_hash": hash_password(PASSWORD), "role": UserRole.EMPLOYEE.value,
        "department": "Product", "designation": "Designer", "manager_id": mgr2["_id"],
    })

    earned = lt_repo.create({"name": "Earned Leave", "description": "Paid vacation", "annual_allowance": 5})
    for u in (hr, mgr1, mgr2, emp1, emp2):
        bal_repo.upsert_allocation(u["_id"], earned["_id"], year, 5)

    def login_as(email: str) -> str:
        client.cookies.clear()
        resp = client.post("/api/v1/auth/login", json={"email": email, "password": PASSWORD})
        assert resp.status_code == 200
        return resp.json()["csrf_token"]

    try:
        yield {
            "client": client,
            "db": test_db,
            "hr": hr,
            "mgr1": mgr1,
            "mgr2": mgr2,
            "emp1": emp1,
            "emp2": emp2,
            "earned": earned,
            "base_mon": base_mon,
            "year": year,
            "login_as": login_as,
        }
    finally:
        app.dependency_overrides.clear()


def test_login_and_rbac_enforcement(api_env):
    c = api_env["client"]
    # Invalid login
    bad = c.post("/api/v1/auth/login", json={"email": "emp1@test.local", "password": "wrong"})
    assert bad.status_code == 401

    # Valid login
    api_env["login_as"]("emp1@test.local")
    me = c.get("/api/v1/auth/me")
    assert me.status_code == 200
    assert "password_hash" not in me.json()
    assert me.json()["role"] == "EMPLOYEE"

    # RBAC blocks
    assert c.get("/api/v1/dashboard/manager").status_code == 403
    assert c.get("/api/v1/dashboard/hr").status_code == 403
    assert c.get("/api/v1/employees").status_code == 403


def test_leave_validation_rules(api_env):
    c = api_env["client"]
    csrf = api_env["login_as"]("emp1@test.local")
    headers = {"X-CSRF-Token": csrf}
    lt_id = str(api_env["earned"]["_id"])
    mon = api_env["base_mon"]

    # Invalid date range (start > end)
    r1 = c.post("/api/v1/leaves", json={
        "leave_type_id": lt_id,
        "start_date": (mon + timedelta(days=3)).isoformat(),
        "end_date": mon.isoformat(),
        "reason": "Reversed date range test",
    }, headers=headers)
    assert r1.status_code == 422

    # Past date rejected
    r2 = c.post("/api/v1/leaves", json={
        "leave_type_id": lt_id,
        "start_date": (date.today() - timedelta(days=5)).isoformat(),
        "end_date": (date.today() - timedelta(days=4)).isoformat(),
        "reason": "Past date test",
    }, headers=headers)
    assert r2.status_code == 422

    # Weekend-only rejected
    sat = mon + timedelta(days=5)
    sun = mon + timedelta(days=6)
    r3 = c.post("/api/v1/leaves", json={
        "leave_type_id": lt_id,
        "start_date": sat.isoformat(),
        "end_date": sun.isoformat(),
        "reason": "Weekend only leave test",
    }, headers=headers)
    assert r3.status_code == 422

    # Insufficient balance (6 working days when only 5 allocated)
    r4 = c.post("/api/v1/leaves", json={
        "leave_type_id": lt_id,
        "start_date": mon.isoformat(),
        "end_date": (mon + timedelta(days=7)).isoformat(),  # Mon -> next Mon = 6 weekdays
        "reason": "Exceeds available balance",
    }, headers=headers)
    assert r4.status_code == 422


def test_full_submit_overlap_approve_duplicate_and_balance_deduction(api_env):
    c = api_env["client"]
    emp_csrf = api_env["login_as"]("emp1@test.local")
    lt_id = str(api_env["earned"]["_id"])
    mon = api_env["base_mon"]

    # Submit 3-day leave (Mon-Wed)
    submit = c.post("/api/v1/leaves", json={
        "leave_type_id": lt_id,
        "start_date": mon.isoformat(),
        "end_date": (mon + timedelta(days=2)).isoformat(),
        "reason": "Family vacation trip",
    }, headers={"X-CSRF-Token": emp_csrf})
    assert submit.status_code == 201
    leave_id = submit.json()["id"]
    assert submit.json()["total_days"] == 3
    assert submit.json()["status"] == "PENDING"

    # Pending does NOT deduct balance
    bal = c.get(f"/api/v1/balances/me?year={api_env['year']}").json()[0]
    assert bal["used_days"] == 0
    assert bal["remaining_days"] == 5

    # Overlap rejected
    overlap = c.post("/api/v1/leaves", json={
        "leave_type_id": lt_id,
        "start_date": (mon + timedelta(days=2)).isoformat(),
        "end_date": (mon + timedelta(days=3)).isoformat(),
        "reason": "Overlapping request test",
    }, headers={"X-CSRF-Token": emp_csrf})
    assert overlap.status_code == 409

    # Unauthorized manager (team 2) cannot approve
    mgr2_csrf = api_env["login_as"]("mgr2@test.local")
    unauth_mgr = c.patch(
        f"/api/v1/leaves/{leave_id}/approve",
        json={"reviewer_remarks": "Trying cross-team approval"},
        headers={"X-CSRF-Token": mgr2_csrf},
    )
    assert unauth_mgr.status_code == 403

    # Authorized manager (team 1) approves
    mgr1_csrf = api_env["login_as"]("mgr1@test.local")
    approved = c.patch(
        f"/api/v1/leaves/{leave_id}/approve",
        json={"reviewer_remarks": "Approved!"},
        headers={"X-CSRF-Token": mgr1_csrf},
    )
    assert approved.status_code == 200
    assert approved.json()["status"] == "APPROVED"

    # Duplicate approval prevented (409 Conflict)
    dup = c.patch(
        f"/api/v1/leaves/{leave_id}/approve",
        json={"reviewer_remarks": "Duplicate"},
        headers={"X-CSRF-Token": mgr1_csrf},
    )
    assert dup.status_code == 409

    # Balance deducted exactly once (3 days)
    api_env["login_as"]("emp1@test.local")
    bal_after = c.get(f"/api/v1/balances/me?year={api_env['year']}").json()[0]
    assert bal_after["used_days"] == 3
    assert bal_after["remaining_days"] == 2


def test_reject_and_cancel_do_not_deduct_balance(api_env):
    c = api_env["client"]
    emp_csrf = api_env["login_as"]("emp1@test.local")
    lt_id = str(api_env["earned"]["_id"])
    mon = api_env["base_mon"]

    # Create and reject
    req1 = c.post("/api/v1/leaves", json={
        "leave_type_id": lt_id,
        "start_date": mon.isoformat(),
        "end_date": (mon + timedelta(days=1)).isoformat(),
        "reason": "First request to reject",
    }, headers={"X-CSRF-Token": emp_csrf}).json()["id"]

    mgr_csrf = api_env["login_as"]("mgr1@test.local")
    # Rejection requires remarks
    bad_rej = c.patch(f"/api/v1/leaves/{req1}/reject", json={"reviewer_remarks": ""}, headers={"X-CSRF-Token": mgr_csrf})
    assert bad_rej.status_code == 422

    ok_rej = c.patch(
        f"/api/v1/leaves/{req1}/reject",
        json={"reviewer_remarks": "Sprint delivery deadline"},
        headers={"X-CSRF-Token": mgr_csrf},
    )
    assert ok_rej.status_code == 200
    assert ok_rej.json()["status"] == "REJECTED"

    # Create and cancel
    emp_csrf = api_env["login_as"]("emp1@test.local")
    req2 = c.post("/api/v1/leaves", json={
        "leave_type_id": lt_id,
        "start_date": (mon + timedelta(days=7)).isoformat(),
        "end_date": (mon + timedelta(days=8)).isoformat(),
        "reason": "Second request to cancel",
    }, headers={"X-CSRF-Token": emp_csrf}).json()["id"]

    cancelled = c.patch(f"/api/v1/leaves/{req2}/cancel", headers={"X-CSRF-Token": emp_csrf})
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "CANCELLED"

    # Balance untouched
    bal = c.get(f"/api/v1/balances/me?year={api_env['year']}").json()[0]
    assert bal["used_days"] == 0
    assert bal["remaining_days"] == 5
