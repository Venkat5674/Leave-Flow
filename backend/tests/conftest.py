"""Pytest configuration for unit and isolated MongoDB integration tests."""
import os
import sys
from pathlib import Path
import uuid

import pytest

# Ensure backend root is importable
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# Guarantee a JWT secret is present for unit tests without hardcoding production secrets
os.environ.setdefault("JWT_SECRET", "pytest-ephemeral-secret-key-only-for-tests-32chars")
os.environ.setdefault("ENVIRONMENT", "test")

from app.config import get_settings
from app.database import ensure_indexes, mongo_manager


@pytest.fixture(scope="session")
def test_db():
    """Connect to an isolated temporary MongoDB database for integration tests.

    Uses TEST_MONGODB_URI or MONGODB_URI with a unique database name that is
    dropped on teardown. Skips cleanly if no MongoDB URI is configured.
    """
    settings = get_settings()
    uri = os.getenv("TEST_MONGODB_URI", "").strip() or settings.mongodb_uri
    if not uri:
        pytest.skip("TEST_MONGODB_URI / MONGODB_URI not configured; skipping live MongoDB integration tests.")

    temp_db_name = f"leaveflow_test_{uuid.uuid4().hex[:8]}"
    db = mongo_manager.connect(uri=uri, db_name=temp_db_name)
    ensure_indexes(db)
    try:
        yield db
    finally:
        if mongo_manager.client is not None:
            mongo_manager.client.drop_database(temp_db_name)
        mongo_manager.disconnect()
