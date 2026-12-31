"""Authentication business logic."""
from typing import Any

from pymongo.database import Database

from app.repositories.user_repo import UserRepository
from app.services.serializers import serialize_user
from app.utils.exceptions import ForbiddenError, UnauthorizedError
from app.utils.security import create_access_token, generate_csrf_token, verify_password


class AuthService:
    def __init__(self, db: Database) -> None:
        self.user_repo = UserRepository(db)

    def login(self, email: str, password: str) -> tuple[dict[str, Any], str, str]:
        user = self.user_repo.find_by_email(email, include_password=True)
        if not user or not verify_password(password, user.get("password_hash", "")):
            raise UnauthorizedError("Invalid email or password.")

        if not user.get("is_active", True):
            raise ForbiddenError("Your account has been deactivated. Please contact HR.")

        user_id_str = str(user["_id"])
        token = create_access_token(user_id=user_id_str, role=user["role"], email=user["email"])
        csrf_token = generate_csrf_token()

        manager_map = (
            self.user_repo.find_many_by_ids([user["manager_id"]])
            if user.get("manager_id")
            else {}
        )
        return serialize_user(user, manager_map), token, csrf_token

    def get_profile(self, user_doc: dict[str, Any]) -> dict[str, Any]:
        manager_map = (
            self.user_repo.find_many_by_ids([user_doc["manager_id"]])
            if user_doc.get("manager_id")
            else {}
        )
        return serialize_user(user_doc, manager_map)
