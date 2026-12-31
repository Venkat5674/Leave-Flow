"""MongoDB ObjectId validation and JSON-safe document serialization helpers."""
from datetime import date, datetime, timezone
from typing import Any

from bson import ObjectId
from bson.errors import InvalidId

from app.utils.exceptions import ValidationAppError


def parse_object_id(value: str | ObjectId, field_name: str = "id") -> ObjectId:
    """Validate and convert a string into a BSON ObjectId."""
    if isinstance(value, ObjectId):
        return value
    if not isinstance(value, str) or not ObjectId.is_valid(value.strip()):
        raise ValidationAppError(f"Invalid {field_name}: '{value}' is not a valid ObjectId.")
    try:
        return ObjectId(value.strip())
    except InvalidId as exc:
        raise ValidationAppError(f"Invalid {field_name}: '{value}'.") from exc


def to_iso_utc(value: datetime | date | str | None) -> str | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        dt = value if value.tzinfo else value.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).isoformat()
    if isinstance(value, date):
        return value.isoformat()
    return str(value)


def serialize_id(value: Any) -> str | None:
    if value is None:
        return None
    if isinstance(value, ObjectId):
        return str(value)
    return str(value)
