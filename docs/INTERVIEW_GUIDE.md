# LeaveFlow — Technical Interview Guide

## 1. Project Objective
LeaveFlow is an employee leave and workforce management web application modeled after modern HR SaaS platforms (such as greytHR). It solves common manual leave-tracking problems—overlapping bookings, stale balances, unauthorized approvals, and poor visibility—using a clean layered architecture.

## 2. Frontend Architecture
- Built with **React 18 + Vite** using JavaScript ES6+ and **Tailwind CSS** (navy `#0F172A`, indigo `#4F46E5`, slate `#F8FAFC`).
- Organized by feature (`features/auth`, `features/leaves`, `features/employees`, `features/dashboard`), shared `components/`, `layouts/DashboardLayout.jsx`, `routes/ProtectedRoute.jsx`, `services/apiClient.js`, and `utils/`.
- Data visualizations use **Recharts** driven strictly by live backend dashboard responses.
- Forms keep only temporary input/validation state locally; domain data lives in Redux Toolkit.

## 3. Backend Architecture
Layered **FastAPI** architecture separating concerns cleanly:
- **Routers (`app/routers/`)**: HTTP paths, query params, status codes, RBAC dependencies. Static routes (`/me`, `/team`) are registered before dynamic `/{id}` routes to prevent path shadowing.
- **Dependencies (`app/dependencies/auth.py`)**: Extracts JWT from HttpOnly cookie (or `Authorization: Bearer` header for API clients), validates CSRF token on cookie-authenticated mutations, verifies active user status, and enforces role checks.
- **Services (`app/services/`)**: Enforces all business rules (dates, overlaps, balances, reporting lines) and wraps multi-document mutations in MongoDB transactions.
- **Repositories (`app/repositories/`)**: Encapsulates all PyMongo queries, regex escaping, projections (`password_hash` excluded), and atomic conditional updates.

## 4. MongoDB Schema Design
Four normalized collections with strict indexing:
- `users`: unique `email`, unique `employee_code`, `manager_id` self-reference, `role`, `is_active`.
- `leave_types`: unique `name`, `annual_allowance`, `is_active`.
- `leave_balances`: compound unique `(employee_id, leave_type_id, year)` so each employee has at most one balance document per leave type per calendar year. `remaining_days` is derived as `allocated_days - used_days`.
- `leave_requests`: references `employee_id`, `manager_id`, `leave_type_id`, `reviewer_id`, storing ISO `YYYY-MM-DD` date strings, `total_days`, `status`, and UTC timestamps.

## 5. Redux Data Flow
Four slices configured via `configureStore`:
1. `authSlice` — `loginUser`, `fetchCurrentUser`, `logoutUser`, `forceLogout`.
2. `leaveSlice` — leave types, personal/team/all paginated requests, personal & HR-selected balances, `submitLeaveRequest`, `approveLeaveRequest`, `rejectLeaveRequest`, `cancelLeaveRequest`, `allocateEmployeeBalances`.
3. `employeeSlice` — paginated employee directory, create/update actions.
4. `dashboardSlice` — role-specific KPI & chart payloads.

Every mutation refreshes affected slice state (and dashboard counts) so the UI stays consistent with MongoDB without duplicating global state in React components. No passwords or tokens are stored in Redux.

## 6. Authentication & Authorization
- Passwords hashed with **bcrypt** (12 rounds, unique salt per password).
- Login issues a signed **JWT** (`sub`, `role`, `email`, `iat`, `exp`) stored in an **HttpOnly, SameSite=Lax** cookie (`Secure` in production), plus a readable CSRF cookie (`leaveflow_csrf_token`) verified via the `X-CSRF-Token` header on state-changing requests.
- `get_current_user` checks the token first (returning `401` immediately without hitting MongoDB), then loads the user and confirms `is_active === True`.
- Every protected endpoint checks role (`EMPLOYEE`, `MANAGER`, `HR`) AND record-level ownership/reporting line on the backend.

## 7. Leave Approval Workflow
1. Employee submits leave (`PENDING`). Balance is checked but **not** deducted.
2. Manager (direct report only) or HR (non-self) reviews:
   - **Approve**: Inside a MongoDB transaction, `conditional_transition_status` atomically moves `PENDING → APPROVED`, and `atomic_deduct` increments `used_days` only if `used_days + total_days <= allocated_days`.
   - **Reject**: Requires non-empty `reviewer_remarks`, transitions `PENDING → REJECTED`, leaves balance unchanged.
3. Employee may cancel only their own `PENDING` request (`PENDING → CANCELLED`).

## 8. Date-Overlap Detection Algorithm
Since dates are stored as ISO `YYYY-MM-DD` strings, chronological ordering equals lexicographical ordering. Two inclusive intervals `[A_start, A_end]` and `[B_start, B_end]` overlap if and only if:

```text
existing.start_date <= new_end_date AND existing.end_date >= new_start_date
```

We query `leave_requests` for the employee with `status IN ["PENDING", "APPROVED"]` using this condition. Rejected and cancelled requests do not block future applications.

## 9. Working-Day Calculation
Uses $O(1)$ math instead of looping across large date spans:
- `total_days = (end - start).days + 1`
- `full_weeks, remainder = divmod(total_days, 7)`
- `working_days = full_weeks * 5` + count of weekdays (`weekday < 5`) in the remaining `< 7` days.
- Public holidays are documented as excluded from the MVP.

## 10. Transaction Management & Concurrency
MongoDB Atlas replica sets support multi-document ACID transactions (`client.start_session()` → `session.start_transaction()`). Combined with conditional `find_one_and_update` queries:
- Two concurrent approval calls race on `{ _id, status: "PENDING" }`; only one succeeds, the other gets `None` and raises `409 Conflict`.
- If `atomic_deduct` fails due to insufficient remaining days, raising inside the transaction aborts and rolls back the status transition cleanly.

## 11. Security Considerations
- bcrypt password hashing, never returning `password_hash` (projection `{"password_hash": 0}`).
- HttpOnly JWT cookies + double-submit CSRF verification + scoped CORS with `allow_credentials=True`.
- `re.escape()` on all search strings before MongoDB `$regex`.
- ObjectId validation before queries (`parse_object_id`) preventing malformed query errors.
- Global exception handlers returning safe JSON without stack traces or connection strings.

## 12. Real Implementation Challenges & Solutions
- **Challenge:** Early test revealed `get_current_user` injected `get_db` via FastAPI `Depends(get_db)`, causing unauthenticated requests to trigger a DB connection attempt (503 when DB env missing) instead of returning `401`.
  - **Solution:** Refactored auth dependency to validate JWT/CSRF first and resolve `get_db` (respecting `app.dependency_overrides`) only after token verification.
- **Challenge:** Preventing duplicate balance deductions during concurrent manager approvals.
  - **Solution:** Paired MongoDB transactions with atomic conditional status transitions and `$expr`-guarded balance increments.
- **Challenge:** Static route shadowing in FastAPI (`/employees/me` matching `/{employee_id}`).
  - **Solution:** Registered `/me` and `/team` routes strictly before parameterized `/{id}` routes.

## 13. Two-Minute Project Explanation
> "LeaveFlow is a full-stack employee leave management system built with FastAPI, MongoDB Atlas, React, Redux Toolkit, and Tailwind CSS. It models three roles—Employee, Manager, and HR—with strict backend authorization. Employees view live balances, submit weekday-calculated leave requests, and cancel pending requests. Managers review only their direct reports' requests with required rejection remarks. HR manages employees, leave types, and annual allocations while viewing live Recharts utilisation analytics. On the backend, I separated routers, services, and repositories, enforced JWT auth using HttpOnly cookies plus CSRF protection, and used MongoDB transactions with conditional updates to prevent overlapping leaves and duplicate balance deductions."

## 14. Five-Minute Technical Explanation
Walk through: (1) Problem & role matrix, (2) Layered FastAPI architecture & static route ordering, (3) MongoDB schema, unique compound index on `(employee_id, leave_type_id, year)`, and query indexes, (4) Working-day $O(1)$ formula & inclusive date-overlap check, (5) Transactional approval flow handling concurrent requests safely, (6) Redux Toolkit store design with 4 slices, async thunks, and CSRF-aware Axios client, (7) Verification via Pytest, ESLint, and Vite production build.

## 15. Twenty Interview Questions & Answers

1. **Why FastAPI over Flask or Django?** Native async/ASGI support, Pydantic v2 validation, automatic OpenAPI/Swagger docs, and lightweight modular structure ideal for REST APIs.
2. **Why MongoDB for an HR MVP?** Flexible document modeling with clear schema enforcement via Pydantic, fast indexed reads, and multi-document ACID transactions on Atlas replica sets.
3. **How do you prevent duplicate balance deductions?** Atomic `find_one_and_update` checking `status == "PENDING"` combined with `$expr`-guarded `$inc` on `used_days` inside a MongoDB transaction.
4. **Why store dates as `YYYY-MM-DD` strings?** Avoids timezone shift bugs on calendar dates and allows lexicographical range comparison (`<=`, `>=`) for overlap queries.
5. **How does the overlap algorithm work?** Two inclusive ranges overlap if `A.start <= B.end && A.end >= B.start`. Checked against `PENDING` and `APPROVED` requests.
6. **Why calculate working days in O(1)?** `divmod(total_days, 7)` avoids looping over arbitrarily long ranges and guarantees deterministic runtime.
7. **Why not deduct balance on submission?** Pending requests may be rejected or cancelled. Deducting only on approval keeps `used_days` tied strictly to confirmed absences, and re-validating on approval guards against over-allocation.
8. **How do you protect against CSRF with HttpOnly cookies?** Double-submit cookie pattern: readable CSRF cookie sent in `X-CSRF-Token` header on mutating requests, compared with `secrets.compare_digest`.
9. **Why keep `password_hash` out of projections?** Defense in depth—even if a serializer changes, repositories strip `password_hash` at the database query level.
10. **What prevents a Manager from approving another team's request?** Service layer verifies `leave.manager_id == reviewer._id` and blocks self-approval (`leave.employee_id == reviewer._id`), returning `403 Forbidden`.
11. **Why validate ObjectIds explicitly?** Prevents raw `InvalidId` errors from surfacing as 500s; returns clean `422 Validation Error` messages.
12. **How does Redux Toolkit improve maintainability?** Centralizes server-backed state across slices with `createAsyncThunk` lifecycle handling (`pending`/`fulfilled`/`rejected`) and eliminates prop drilling across dashboards.
13. **What lives in local state vs Redux?** Form drafts, modal open toggles, and filter UI live in local state; authenticated user, leave lists, balances, employees, and dashboard stats live in Redux.
14. **How are route collisions prevented in FastAPI?** Static routes like `/leaves/me` and `/employees/me` are declared before dynamic `/{id}` routes.
15. **How do you handle NoSQL injection / regex issues?** All filters are explicitly typed via Pydantic/FastAPI parameters (never accepting raw query dicts), and search strings are escaped with `re.escape()`.
16. **How is the compound index on `leave_balances` useful?** Guarantees one record per `(employee_id, leave_type_id, year)` and makes balance lookup O(log n).
17. **What happens if a deactivated employee still holds a valid JWT?** `get_current_user` fetches the user document on every request and rejects `is_active == False` with `403 Forbidden`.
18. **Why prevent cross-year requests in the MVP?** Balances are keyed by calendar `year`; requiring separate requests keeps deduction accounting unambiguous without splitting transactions across two years.
19. **How would you add public holidays?** Introduce a `holidays` collection indexed by `(date, location)`, query holidays inside `[start_date, end_date]` falling on Mon–Fri, and subtract their count.
20. **How did you isolate tests?** Unit tests run without a database; integration tests create a temporary `leaveflow_test_<uuid>` database via `conftest.py` and drop it automatically in teardown.
