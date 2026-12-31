"""UTC timestamp, working-day calculation, and overlap detection utilities.

Note: Public holidays are intentionally excluded from the MVP working-day calculation.
"""
from datetime import date, datetime, timedelta, timezone

from app.utils.exceptions import ValidationAppError


def utc_now() -> datetime:
    """Return timezone-aware current UTC datetime."""
    return datetime.now(timezone.utc)


def today_utc() -> date:
    """Return current UTC calendar date."""
    return utc_now().date()


def parse_iso_date(value: date | str) -> date:
    """Normalize date or YYYY-MM-DD string into a `date` object."""
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    try:
        return date.fromisoformat(value.strip())
    except (ValueError, AttributeError) as exc:
        raise ValidationAppError(f"Invalid date format '{value}'. Expected YYYY-MM-DD.") from exc


def calculate_working_days(start_date: date, end_date: date) -> int:
    """Count working days (Monday-Friday) between start_date and end_date inclusive."""
    if end_date < start_date:
        return 0
    total_days = (end_date - start_date).days + 1
    full_weeks, remainder = divmod(total_days, 7)
    working_days = full_weeks * 5
    start_weekday = start_date.weekday()  # Mon=0 .. Sun=6
    for offset in range(remainder):
        if (start_weekday + offset) % 7 < 5:
            working_days += 1
    return working_days


def date_ranges_overlap(start_a: date, end_a: date, start_b: date, end_b: date) -> bool:
    """Inclusive date-range overlap check: [start_a, end_a] ∩ [start_b, end_b] ≠ ∅."""
    return start_a <= end_b and end_a >= start_b
