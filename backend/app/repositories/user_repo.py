"""Database access layer for the `users` collection."""
import re
from typing import Any

from bson import ObjectId
from pymongo.client_session import ClientSession
from pymongo.database import Database

from app.utils.dates import utc_now

PUBLIC_PROJECTION = {"password_hash": 0}


class UserRepository:
    def __init__(self, db: Database) -> None:
        self.collection = db.users

    def find_by_id(self, user_id: ObjectId, include_password: bool = False, session: ClientSession | None = None) -> dict[str, Any] | None:
        proj = None if include_password else PUBLIC_PROJECTION
        return self.collection.find_one({"_id": user_id}, proj, session=session)

    def find_by_email(self, email: str, include_password: bool = False) -> dict[str, Any] | None:
        proj = None if include_password else PUBLIC_PROJECTION
        return self.collection.find_one({"email": email.strip().lower()}, proj)

    def find_by_employee_code(self, code: str) -> dict[str, Any] | None:
        return self.collection.find_one({"employee_code": code.strip().upper()}, PUBLIC_PROJECTION)

    def find_many_by_ids(self, ids: list[ObjectId]) -> dict[ObjectId, dict[str, Any]]:
        if not ids:
            return {}
        docs = self.collection.find({"_id": {"$in": list(set(ids))}}, PUBLIC_PROJECTION)
        return {doc["_id"]: doc for doc in docs}

    def list_direct_reports(self, manager_id: ObjectId) -> list[dict[str, Any]]:
        return list(
            self.collection.find({"manager_id": manager_id}, PUBLIC_PROJECTION).sort("full_name", 1)
        )

    def list_all(
        self,
        *,
        search: str | None = None,
        role: str | None = None,
        department: str | None = None,
        manager_id: ObjectId | None = None,
        is_active: bool | None = None,
        page: int = 1,
        limit: int = 20,
    ) -> tuple[list[dict[str, Any]], int]:
        query: dict[str, Any] = {}
        if role:
            query["role"] = role
        if department:
            query["department"] = {"$regex": f"^{re.escape(department.strip())}$", "$options": "i"}
        if manager_id is not None:
            query["manager_id"] = manager_id
        if is_active is not None:
            query["is_active"] = is_active
        if search and search.strip():
            pattern = re.escape(search.strip())
            query["$or"] = [
                {"full_name": {"$regex": pattern, "$options": "i"}},
                {"email": {"$regex": pattern, "$options": "i"}},
                {"employee_code": {"$regex": pattern, "$options": "i"}},
                {"department": {"$regex": pattern, "$options": "i"}},
                {"designation": {"$regex": pattern, "$options": "i"}},
            ]

        total = self.collection.count_documents(query)
        skip = max(0, (page - 1) * limit)
        items = list(
            self.collection.find(query, PUBLIC_PROJECTION)
            .sort([("full_name", 1)])
            .skip(skip)
            .limit(limit)
        )
        return items, total

    def create(self, data: dict[str, Any], session: ClientSession | None = None) -> dict[str, Any]:
        now = utc_now()
        doc = {
            **data,
            "email": data["email"].strip().lower(),
            "employee_code": data["employee_code"].strip().upper(),
            "is_active": data.get("is_active", True),
            "created_at": now,
            "updated_at": now,
        }
        result = self.collection.insert_one(doc, session=session)
        doc["_id"] = result.inserted_id
        doc.pop("password_hash", None)
        return doc

    def update(self, user_id: ObjectId, updates: dict[str, Any], session: ClientSession | None = None) -> dict[str, Any] | None:
        updates["updated_at"] = utc_now()
        return self.collection.find_one_and_update(
            {"_id": user_id},
            {"$set": updates},
            projection=PUBLIC_PROJECTION,
            return_document=True,
            session=session,
        )

    def count_all(self, query: dict[str, Any] | None = None) -> int:
        return self.collection.count_documents(query or {})

    def department_headcount(self) -> list[dict[str, Any]]:
        pipeline = [
            {"$match": {"is_active": True}},
            {"$group": {"_id": "$department", "count": {"$sum": 1}}},
            {"$sort": {"count": -1, "_id": 1}},
        ]
        return list(self.collection.aggregate(pipeline))
