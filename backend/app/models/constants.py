"""Domain enums and constants."""
from enum import Enum


class UserRole(str, Enum):
    EMPLOYEE = "EMPLOYEE"
    MANAGER = "MANAGER"
    HR = "HR"


class LeaveStatus(str, Enum):
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    CANCELLED = "CANCELLED"


DEFAULT_LEAVE_TYPES = [
    {
        "name": "Casual Leave",
        "description": "Short-notice personal errands, family commitments, or unplanned needs.",
        "annual_allowance": 8,
    },
    {
        "name": "Sick Leave",
        "description": "Paid medical appointments, illness recovery, and health-related absences.",
        "annual_allowance": 12,
    },
    {
        "name": "Earned Leave",
        "description": "Planned annual vacation and personal rest accrued across the year.",
        "annual_allowance": 18,
    },
]
