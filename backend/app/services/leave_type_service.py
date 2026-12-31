"""Leave type management business logic."""
from typing import Any

from pymongo.database import Database
from pymongo.errors import DuplicateKeyError

from app.repositories.leave_type_repo import LeaveTypeRepository
from app.schemas.leave_type import LeaveTypeCreate, LeaveTypeUpdate
from app.services.serializers import serialize_leave_type
from app.utils.exceptions import ConflictError, NotFoundError
from app.utils.objectid import parse_object_id


class LeaveTypeService:
    def __init__(self, db: Database) -> None:
        self.repo = LeaveTypeRepository(db)

    def list_leave_types(self, active_only: bool = False) -> list[dict[str, Any]]:
        docs = self.repo.list_all(active_only=active_only)
        return [serialize_leave_type(doc) for doc in docs]

    def create_leave_type(self, payload: LeaveTypeCreate) -> dict[str, Any]:
        if self.repo.find_by_name(payload.name):
            raise ConflictError(f"Leave type '{payload.name}' already exists.")
        try:
            doc = self.repo.create(payload.model_dump())
        except DuplicateKeyError as exc:
            raise ConflictError(f"Leave type '{payload.name}' already exists.") from exc
        return serialize_leave_type(doc)

    def update_leave_type(self, leave_type_id_str: str, payload: LeaveTypeUpdate) -> dict[str, Any]:
        lt_oid = parse_object_id(leave_type_id_str, "leave_type_id")
        existing = self.repo.find_by_id(lt_oid)
        if not existing:
            raise NotFoundError("Leave type not found.")

        updates = payload.model_dump(exclude_unset=True)
        if "name" in updates and updates["name"]:
            clash = self.repo.find_by_name(updates["name"])
            if clash and clash["_id"] != lt_oid:
                raise ConflictError(f"Leave type '{updates['name']}' already exists.")

        if not updates:
            return serialize_leave_type(existing)

        updated = self.repo.update(lt_oid, updates)
        if not updated:
            raise NotFoundError("Leave type not found.")
        return serialize_leave_type(updated)
