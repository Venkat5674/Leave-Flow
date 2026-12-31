"""Shared document-to-response serializers for service layer."""
from typing import Any

from bson import ObjectId

from app.utils.objectid import serialize_id, to_iso_utc


def serialize_user(doc: dict[str, Any], manager_map: dict[ObjectId, dict[str, Any]] | None = None) -> dict[str, Any]:
    manager_id = doc.get("manager_id")
    manager_name = None
    if manager_id and manager_map and manager_id in manager_map:
        manager_name = manager_map[manager_id].get("full_name")
    return {
        "id": serialize_id(doc["_id"]),
        "employee_code": doc["employee_code"],
        "full_name": doc["full_name"],
        "email": doc["email"],
        "role": doc["role"],
        "department": doc["department"],
        "designation": doc["designation"],
        "manager_id": serialize_id(manager_id),
        "manager_name": manager_name,
        "is_active": bool(doc.get("is_active", True)),
        "created_at": to_iso_utc(doc.get("created_at")),
        "updated_at": to_iso_utc(doc.get("updated_at")),
    }


def serialize_leave_type(doc: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": serialize_id(doc["_id"]),
        "name": doc["name"],
        "description": doc.get("description", ""),
        "annual_allowance": int(doc["annual_allowance"]),
        "is_active": bool(doc.get("is_active", True)),
        "created_at": to_iso_utc(doc.get("created_at")),
    }


def serialize_balance(
    doc: dict[str, Any],
    *,
    user_map: dict[ObjectId, dict[str, Any]] | None = None,
    leave_type_map: dict[ObjectId, dict[str, Any]] | None = None,
) -> dict[str, Any]:
    emp = user_map.get(doc["employee_id"]) if user_map else None
    lt = leave_type_map.get(doc["leave_type_id"]) if leave_type_map else None
    allocated = int(doc.get("allocated_days", 0))
    used = int(doc.get("used_days", 0))
    return {
        "id": serialize_id(doc["_id"]),
        "employee_id": serialize_id(doc["employee_id"]),
        "employee_name": emp.get("full_name") if emp else None,
        "employee_code": emp.get("employee_code") if emp else None,
        "leave_type_id": serialize_id(doc["leave_type_id"]),
        "leave_type_name": lt.get("name") if lt else None,
        "year": int(doc["year"]),
        "allocated_days": allocated,
        "used_days": used,
        "remaining_days": max(0, allocated - used),
        "updated_at": to_iso_utc(doc.get("updated_at")),
    }


def serialize_leave_request(
    doc: dict[str, Any],
    *,
    user_map: dict[ObjectId, dict[str, Any]] | None = None,
    leave_type_map: dict[ObjectId, dict[str, Any]] | None = None,
) -> dict[str, Any]:
    emp = user_map.get(doc["employee_id"]) if user_map else None
    mgr = user_map.get(doc["manager_id"]) if (user_map and doc.get("manager_id")) else None
    rev = user_map.get(doc["reviewer_id"]) if (user_map and doc.get("reviewer_id")) else None
    lt = leave_type_map.get(doc["leave_type_id"]) if leave_type_map else None
    return {
        "id": serialize_id(doc["_id"]),
        "employee_id": serialize_id(doc["employee_id"]),
        "employee_name": emp.get("full_name") if emp else None,
        "employee_code": emp.get("employee_code") if emp else None,
        "department": emp.get("department") if emp else None,
        "manager_id": serialize_id(doc.get("manager_id")),
        "manager_name": mgr.get("full_name") if mgr else None,
        "leave_type_id": serialize_id(doc["leave_type_id"]),
        "leave_type_name": lt.get("name") if lt else None,
        "start_date": doc["start_date"],
        "end_date": doc["end_date"],
        "total_days": int(doc["total_days"]),
        "reason": doc["reason"],
        "status": doc["status"],
        "reviewer_id": serialize_id(doc.get("reviewer_id")),
        "reviewer_name": rev.get("full_name") if rev else None,
        "reviewer_remarks": doc.get("reviewer_remarks"),
        "reviewed_at": to_iso_utc(doc.get("reviewed_at")),
        "created_at": to_iso_utc(doc.get("created_at")),
        "updated_at": to_iso_utc(doc.get("updated_at")),
    }
