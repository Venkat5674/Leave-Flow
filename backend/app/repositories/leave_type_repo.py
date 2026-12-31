"""Database access layer for the `leave_types` collection."""
import re
from typing import Any

from bson import ObjectId
from pymongo.client_session import ClientSession
from pymongo.database import Database

from app.utils.dates import utc_now


class LeaveTypeRepository:
    def __init__(self, db: Database) -> None:
        self.collection = db.leave_types

    def find_by_id(self, leave_type_id: ObjectId, session: ClientSession | None = None) -> dict[str, Any] | None:
        return self.collection.find_one({"_id": leave_type_id}, session=session)

    def find_by_name(self, name: str) -> dict[str, Any] | None:
        return self.collection.find_one({"name": {"$regex": f"^{re.escape(name.strip())}$", "$options": "i"}})

    def find_many_by_ids(self, ids: list[ObjectId]) -> dict[ObjectId, dict[str, Any]]:
        if not ids:
            return {}
        docs = self.collection.find({"_id": {"$in": list(set(ids))}})
        return {doc["_id"]: doc for doc in docs}

    def list_all(self, active_only: bool = False) -> list[dict[str, Any]]:
        query: dict[str, Any] = {"is_active": True} if active_only else {}
        return list(self.collection.find(query).sort("name", 1))

    def create(self, data: dict[str, Any], session: ClientSession | None = None) -> dict[str, Any]:
        doc = {
            "name": data["name"].strip(),
            "description": data.get("description", "").strip(),
            "annual_allowance": int(data["annual_allowance"]),
            "is_active": bool(data.get("is_active", True)),
            "created_at": utc_now(),
        }
        result = self.collection.insert_one(doc, session=session)
        doc["_id"] = result.inserted_id
        return doc

    def update(self, leave_type_id: ObjectId, updates: dict[str, Any], session: ClientSession | None = None) -> dict[str, Any] | None:
        return self.collection.find_one_and_update(
            {"_id": leave_type_id},
            {"$set": updates},
            return_document=True,
            session=session,
        )
