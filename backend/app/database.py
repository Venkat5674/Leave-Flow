"""MongoDB client lifecycle, index initialization, and transaction helper."""
from contextlib import contextmanager
import logging
from typing import Iterator

from pymongo import ASCENDING, DESCENDING, MongoClient
from pymongo.client_session import ClientSession
from pymongo.database import Database
from pymongo.errors import PyMongoError

from app.config import get_settings

logger = logging.getLogger(__name__)


class MongoManager:
    """Manages a single shared PyMongo client for the application process."""

    def __init__(self) -> None:
        self.client: MongoClient | None = None
        self.db: Database | None = None

    def connect(self, uri: str | None = None, db_name: str | None = None) -> Database:
        settings = get_settings()
        target_uri = uri or settings.mongodb_uri
        target_db = db_name or settings.database_name

        if not target_uri:
            raise RuntimeError(
                "MONGODB_URI is not configured. Set it in backend/.env to connect to MongoDB Atlas."
            )

        self.client = MongoClient(
            target_uri,
            serverSelectionTimeoutMS=5000,
            connectTimeoutMS=5000,
            tz_aware=True,
        )
        # Verify connectivity early without logging URI/credentials
        self.client.admin.command("ping")
        self.db = self.client[target_db]
        ensure_indexes(self.db)
        logger.info("Connected to MongoDB database '%s'.", target_db)
        return self.db

    def disconnect(self) -> None:
        if self.client is not None:
            self.client.close()
            self.client = None
            self.db = None

    def get_database(self) -> Database:
        if self.db is None:
            return self.connect()
        return self.db

    def ping(self) -> bool:
        if self.client is None:
            return False
        try:
            self.client.admin.command("ping")
            return True
        except PyMongoError:
            return False


mongo_manager = MongoManager()


def ensure_indexes(db: Database) -> None:
    """Create all required unique and query-performance indexes idempotently."""
    # users
    db.users.create_index([("email", ASCENDING)], unique=True, name="uq_users_email")
    db.users.create_index([("employee_code", ASCENDING)], unique=True, name="uq_users_employee_code")
    db.users.create_index([("role", ASCENDING), ("is_active", ASCENDING)], name="idx_users_role_active")
    db.users.create_index([("manager_id", ASCENDING)], name="idx_users_manager_id")

    # leave_types
    db.leave_types.create_index([("name", ASCENDING)], unique=True, name="uq_leave_types_name")
    db.leave_types.create_index([("is_active", ASCENDING)], name="idx_leave_types_active")

    # leave_balances
    db.leave_balances.create_index(
        [("employee_id", ASCENDING), ("leave_type_id", ASCENDING), ("year", ASCENDING)],
        unique=True,
        name="uq_balances_emp_type_year",
    )
    db.leave_balances.create_index([("employee_id", ASCENDING), ("year", ASCENDING)], name="idx_balances_emp_year")

    # leave_requests
    db.leave_requests.create_index(
        [("employee_id", ASCENDING), ("status", ASCENDING), ("start_date", ASCENDING)],
        name="idx_requests_emp_status_dates",
    )
    db.leave_requests.create_index(
        [("manager_id", ASCENDING), ("status", ASCENDING), ("created_at", DESCENDING)],
        name="idx_requests_mgr_status_created",
    )
    db.leave_requests.create_index(
        [("status", ASCENDING), ("created_at", DESCENDING)],
        name="idx_requests_status_created",
    )
    db.leave_requests.create_index(
        [("start_date", ASCENDING), ("end_date", ASCENDING)],
        name="idx_requests_date_range",
    )


@contextmanager
def run_in_transaction(db: Database) -> Iterator[ClientSession]:
    """Run critical multi-document operations inside a MongoDB transaction.

    MongoDB Atlas clusters (replica sets) natively support multi-document ACID
    transactions via sessions.
    """
    client = db.client
    with client.start_session() as session:
        with session.start_transaction():
            yield session
