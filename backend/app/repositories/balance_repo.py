"""Database access layer for the `leave_balances` collection."""
from typing import Any

from bson import ObjectId
from pymongo.client_session import ClientSession
from pymongo.database import Database

from app.utils.dates import utc_now


class LeaveBalanceRepository:
    def __init__(self, db: Database) -> None:
        self.collection = db.leave_balances

    def find_one(
        self,
        employee_id: ObjectId,
        leave_type_id: ObjectId,
        year: int,
        session: ClientSession | None = None,
    ) -> dict[str, Any] | None:
        return self.collection.find_one(
            {
                "employee_id": employee_id,
                "leave_type_id": leave_type_id,
                "year": int(year),
            },
            session=session,
        )

    def list_for_employee(self, employee_id: ObjectId, year: int) -> list[dict[str, Any]]:
        return list(
            self.collection.find({"employee_id": employee_id, "year": int(year)}).sort("leave_type_id", 1)
        )

    def upsert_allocation(
        self,
        employee_id: ObjectId,
        leave_type_id: ObjectId,
        year: int,
        allocated_days: int,
        session: ClientSession | None = None,
    ) -> dict[str, Any]:
        now = utc_now()
        return self.collection.find_one_and_update(
            {
                "employee_id": employee_id,
                "leave_type_id": leave_type_id,
                "year": int(year),
            },
            {
                "$set": {
                    "allocated_days": int(allocated_days),
                    "updated_at": now,
                },
                "$setOnInsert": {
                    "used_days": 0,
                },
            },
            upsert=True,
            return_document=True,
            session=session,
        )

    def atomic_deduct(
        self,
        employee_id: ObjectId,
        leave_type_id: ObjectId,
        year: int,
        days_to_deduct: int,
        session: ClientSession | None = None,
    ) -> dict[str, Any] | None:
        """Atomically increment used_days ONLY if sufficient balance remains.

        Prevents race-condition over-deduction even under concurrent requests.
        """
        return self.collection.find_one_and_update(
            {
                "employee_id": employee_id,
                "leave_type_id": leave_type_id,
                "year": int(year),
                "$expr": {
                    "$lte": [
                        {"$add": ["$used_days", int(days_to_deduct)]},
                        "$allocated_days",
                    ]
                },
            },
            {
                "$inc": {"used_days": int(days_to_deduct)},
                "$set": {"updated_at": utc_now()},
            },
            return_document=True,
            session=session,
        )

    def utilisation_by_type(self, year: int) -> list[dict[str, Any]]:
        pipeline = [
            {"$match": {"year": int(year)}},
            {
                "$group": {
                    "_id": "$leave_type_id",
                    "allocated_days": {"$sum": "$allocated_days"},
                    "used_days": {"$sum": "$used_days"},
                }
            },
        ]
        return list(self.collection.aggregate(pipeline))
