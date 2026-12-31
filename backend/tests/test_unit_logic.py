"""Unit tests for pure domain logic, security helpers, and unauthenticated API behavior."""
from datetime import date

from bson import ObjectId
from fastapi.testclient import TestClient
import pytest

from app.main import app
from app.utils.dates import calculate_working_days, date_ranges_overlap
from app.utils.exceptions import UnauthorizedError, ValidationAppError
from app.utils.objectid import parse_object_id
from app.utils.security import (
    create_access_token,
    csrf_tokens_match,
    decode_access_token,
    generate_csrf_token,
    hash_password,
    verify_password,
)


def test_working_days_excludes_weekends():
    # Mon 2027-01-04 to Sun 2027-01-10 -> 5 working days
    assert calculate_working_days(date(2027, 1, 4), date(2027, 1, 10)) == 5
    # Two full weeks + Monday = 11 working days
    assert calculate_working_days(date(2027, 1, 4), date(2027, 1, 18)) == 11
    # Single Saturday -> 0
    assert calculate_working_days(date(2027, 1, 9), date(2027, 1, 9)) == 0
    # Sat to Sun -> 0
    assert calculate_working_days(date(2027, 1, 9), date(2027, 1, 10)) == 0
    # Reversed range -> 0
    assert calculate_working_days(date(2027, 1, 10), date(2027, 1, 4)) == 0


def test_date_overlap_detection():
    assert date_ranges_overlap(date(2027, 2, 1), date(2027, 2, 5), date(2027, 2, 5), date(2027, 2, 8)) is True
    assert date_ranges_overlap(date(2027, 2, 1), date(2027, 2, 10), date(2027, 2, 3), date(2027, 2, 6)) is True
    assert date_ranges_overlap(date(2027, 2, 1), date(2027, 2, 4), date(2027, 2, 5), date(2027, 2, 8)) is False


def test_password_hash_and_verify():
    hashed = hash_password("MySecurePass@2026")
    assert hashed != "MySecurePass@2026"
    assert hashed.startswith("$2")
    assert verify_password("MySecurePass@2026", hashed) is True
    assert verify_password("WrongPass", hashed) is False


def test_jwt_create_decode_and_invalid_token():
    uid = str(ObjectId())
    token = create_access_token(user_id=uid, role="EMPLOYEE", email="test@leaveflow.com")
    payload = decode_access_token(token)
    assert payload["sub"] == uid
    assert payload["role"] == "EMPLOYEE"
    assert payload["email"] == "test@leaveflow.com"

    with pytest.raises(UnauthorizedError):
        decode_access_token("not.a.valid.jwt")


def test_csrf_double_submit_matcher():
    token = generate_csrf_token()
    assert csrf_tokens_match(token, token) is True
    assert csrf_tokens_match(token, "different") is False
    assert csrf_tokens_match(None, token) is False


def test_object_id_validation():
    oid = ObjectId()
    assert parse_object_id(str(oid)) == oid
    with pytest.raises(ValidationAppError):
        parse_object_id("not-an-object-id", "leave_id")


def test_health_and_unauthorized_routes():
    client = TestClient(app)
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["service"] == "LeaveFlow API"

    # Protected routes return 401 without authentication
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/leaves/me").status_code == 401
    assert client.get("/api/v1/dashboard/hr").status_code == 401
