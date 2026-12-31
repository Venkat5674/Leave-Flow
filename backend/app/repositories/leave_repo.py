"""Database access layer for the `leave_requests` collection."""
from typing import Any

from bson import ObjectId
from pymongo.client_session import ClientSession
from pymongo.database import Database

from app.models.constants import LeaveStatus
from app.utils.dates import utc_now


class LeaveRequestRepository:
    def __init__(self, db: Database) -> None:
        self.collection = db.leave_requests

    def find_by_id(self, request_id: ObjectId, session: ClientSession | None = None) -> dict[str, Any] | None:
        return self.collection.find_one({"_id": request_id}, session=session)

    def find_overlapping(
        self,
        employee_id: ObjectId,
        start_date_iso: str,
        end_date_iso: str,
        exclude_id: ObjectId | None = None,
        session: ClientSession | None = None,
    ) -> dict[str, Any] | None:
        """Detect any overlapping PENDING or APPROVED leave request.

        Since ISO dates (YYYY-MM-DD) preserve chronological order lexicographically,
        range overlap is `existing.start_date <= new_end AND existing.end_date >= new_start`.
        """
        query: dict[str, Any] = {
            "employee_id": employee_id,
            "status": {"$in": [LeaveStatus.PENDING.value, LeaveStatus.APPROVED.value]},
            "start_date": {"$lte": end_date_iso},
            "end_date": {"$gte": start_date_iso},
        }
        if exclude_id is not None:
            query["_id"] = {"$ne": exclude_id}
        return self.collection.find_one(query, session=session)

    def create(self, data: dict[str, Any], session: ClientSession | None = None) -> dict[str, Any]:
        now = utc_now()
        doc = {
            "employee_id": data["employee_id"],
            "manager_id": data.get("manager_id"),
            "leave_type_id": data["leave_type_id"],
            "start_date": data["start_date"],
            "end_date": data["end_date"],
            "total_days": int(data["total_days"]),
            "reason": data["reason"],
            "status": LeaveStatus.PENDING.value,
            "reviewer_id": None,
            "reviewer_remarks": None,
            "reviewed_at": None,
            "created_at": now,
            "updated_at": now,
        }
        result = self.collection.insert_one(doc, session=session)
        doc["_id"] = result.inserted_id
        return doc

    def conditional_transition_status(
        self,
        request_id: ObjectId,
        expected_status: str,
        new_status: str,
        reviewer_id: ObjectId | None = None,
        reviewer_remarks: str | None = None,
        session: ClientSession | None = None,
    ) -> dict[str, Any] | None:
        """Atomically transition status ONLY if the current status matches `expected_status`."""
        now = utc_now()
        updates: dict[str, Any] = {
            "status": new_status,
            "updated_at": now,
        }
        if reviewer_id is not None:
            updates["reviewer_id"] = reviewer_id
            updates["reviewed_at"] = now
        if reviewer_remarks is not None:
            updates["reviewer_remarks"] = reviewer_remarks

        return self.collection.find_one_and_update(
            {"_id": request_id, "status": expected_status},
            {"$set": updates},
            return_document=True,
            session=session,
        )

    def list_requests(
        self,
        *,
        employee_id: ObjectId | None = None,
        manager_id: ObjectId | None = None,
        employee_ids: list[ObjectId] | None = None,
        status: str | None = None,
        leave_type_id: ObjectId | None = None,
        page: int = 1,
        limit: int = 20,
    ) -> tuple[list[dict[str, Any]], int]:
        query: dict[str, Any] = {}
        if employee_id is not None:
            query["employee_id"] = employee_id
        elif employee_ids is not None:
            query["employee_id"] = {"$in": employee_ids}
        if manager_id is not None:
            query["manager_id"] = manager_id
        if status:
            query["status"] = status
        if leave_type_id is not None:
            query["leave_type_id"] = leave_type_id

        total = self.collection.count_documents(query)
        skip = max(0, (page - 1) * limit)
        items = list(
            self.collection.find(query)
            .sort([("created_at", -1)])
            .skip(skip)
            .limit(limit)
        )
        return items, total

    def count_by_status(self, match_filter: dict[str, Any] | None = None) -> dict[str, int]:
        pipeline: list[dict[str, Any]] = []
        if match_filter:
            pipeline.append({"$match": match_filter})
        pipeline.append({"$group": {"_id": "$status", "count": {"$sum": 1}}})
        rows = list(self.collection.aggregate(pipeline))
        return {row["_id"]: row["count"] for row in rows}

    def count_on_leave_on_date(self, date_iso: str, extra_filter: dict[str, Any] | None = None) -> int:
        query: dict[str, Any] = {
            "status": LeaveStatus.APPROVED.value,
            "start_date": {"$lte": date_iso},
            "end_date": {"$gte": date_iso},
        }
        if extra_filter:
            query.update(extra_filter)
        return self.collection.count_documents(query)
