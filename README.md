# LeaveFlow — Employee Leave & Workforce Management System

LeaveFlow is a full-stack HR SaaS MVP for managing employee leave requests, reporting-line approvals, annual leave balances, and organisation-wide workforce analytics.

## Problem Statement

Manual spreadsheets and email threads make employee leave tracking error-prone: dates overlap, balances drift out of sync after concurrent approvals, and HR lacks visibility into utilisation across departments. LeaveFlow centralises leave operations into a role-based web application backed by FastAPI, PyMongo, MongoDB Atlas, React, and Redux Toolkit.

## Key Features

- **Role-Based Access Control (Employee, Manager, HR):** Enforced on every backend endpoint using JWT authentication (HttpOnly cookie + optional Bearer token for API clients) and double-submit CSRF protection for cookie-authenticated mutations.
- **Employee Portal:** Personal dashboard with Recharts balance breakdown, weekday-only leave application, history filtering by status/leave type, cancellation of pending requests, and profile view.
- **Manager Workspace:** Team KPI dashboard with Recharts status chart, pending approvals queue scoped strictly to direct reports, approval remarks, mandatory rejection reasons, team directory, and team leave history.
- **HR Administration:** Organisation dashboard with live utilisation & status charts, employee CRUD (role & manager assignment, activate/deactivate), leave type configuration, annual leave allocation (preventing allocation below already used days), and full request audit log.
- **Data Integrity & Concurrency Safety:** MongoDB multi-document transactions and conditional updates (`find_one_and_update`) guarantee that approvals transition `PENDING → APPROVED` and deduct leave balances **at most once**.

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite, JavaScript ES6+, Tailwind CSS, Redux Toolkit, React Redux, React Router, Axios, Lucide React, Recharts, React Hot Toast |
| **Backend** | Python 3.12, FastAPI, Uvicorn, PyMongo, Pydantic, PyJWT, bcrypt, python-dotenv, Pytest |
| **Database** | MongoDB Atlas (unique & compound indexes, multi-document transactions) |
| **Tooling** | ESLint, Swagger UI (`/docs`), ReDoc (`/redoc`), Vercel & Render configs |

## Architecture

```mermaid
flowchart LR
  subgraph Client["React + Vite Frontend"]
    UI["Pages & Reusable Components"]
    RTK["Redux Toolkit Store\n(auth / leaves / employees / dashboard)"]
    AX["Axios Client\n(withCredentials + X-CSRF-Token)"]
    UI --> RTK --> AX
  end

  subgraph API["FastAPI Backend (/api/v1)"]
    R["Routers + RBAC Dependencies"]
    S["Services\n(Validation, Dates, Transactions)"]
    REPO["Repositories\n(PyMongo Queries)"]
    R --> S --> REPO
  end

  subgraph DB["MongoDB Atlas"]
    U[("users")]
    LT[("leave_types")]
    LB[("leave_balances")]
    LR[("leave_requests")]
  end

  AX -->|"HTTPS / JSON + HttpOnly JWT Cookie"| R
  REPO --> U
  REPO --> LT
  REPO --> LB
  REPO --> LR
```

## MongoDB Collections & Indexes

| Collection | Key Fields | Indexes |
| --- | --- | --- |
| `users` | `employee_code`, `full_name`, `email`, `password_hash`, `role`, `department`, `designation`, `manager_id`, `is_active`, timestamps | Unique `email`, Unique `employee_code`, `(role, is_active)`, `manager_id` |
| `leave_types` | `name`, `description`, `annual_allowance`, `is_active`, `created_at` | Unique `name`, `is_active` |
| `leave_balances` | `employee_id`, `leave_type_id`, `year`, `allocated_days`, `used_days`, `updated_at` | Compound Unique `(employee_id, leave_type_id, year)`, `(employee_id, year)` |
| `leave_requests` | `employee_id`, `manager_id`, `leave_type_id`, `start_date`, `end_date`, `total_days`, `reason`, `status`, `reviewer_id`, `reviewer_remarks`, `reviewed_at`, timestamps | `(employee_id, status, start_date)`, `(manager_id, status, created_at)`, `(status, created_at)`, `(start_date, end_date)` |

## Role-Based Permissions

| Capability | Employee | Manager | HR Admin |
| --- | :---: | :---: | :---: |
| Login / View own profile | Yes | Yes | Yes |
| Submit / view / cancel own pending leave | Yes | Yes | Yes (API) |
| View own leave balances | Yes | Yes | Yes |
| View direct reports & team leave history | — | Yes (team only) | Yes (all) |
| Approve / reject direct reports' pending requests | — | Yes (team only) | Yes (non-self) |
| Create / edit / deactivate employees | — | — | Yes |
| Configure leave types | — | — | Yes |
| Allocate employee leave balances | — | — | Yes |
| View organisation-wide dashboard & all requests | — | — | Yes |

## Local Installation & Setup

### Prerequisites
- Python 3.11+
- Node.js 18+
- A **MongoDB Atlas** cluster (free M0 tier works; supports multi-document transactions)

### 1. Backend Setup

```bash
cd backend
python -m venv venv
# Windows PowerShell:
.\venv\Scripts\Activate.ps1
# macOS/Linux:
# source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
```

Edit `backend/.env` with your real values:

```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/?retryWrites=true&w=majority
DATABASE_NAME=leaveflow
JWT_SECRET=<generate-a-long-random-string>
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
FRONTEND_URL=http://localhost:5173
ENVIRONMENT=development
```

Seed development demo data (idempotent — disabled when `ENVIRONMENT=production`):

```bash
python seed.py
```

Run the FastAPI server:

```bash
uvicorn app.main:app --reload --port 8000
```

- **Backend API:** http://localhost:8000/api/v1
- **Health Check:** http://localhost:8000/api/health
- **Swagger UI:** http://localhost:8000/docs
- **ReDoc:** http://localhost:8000/redoc

### 2. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

- **Frontend App:** http://localhost:5173

## Development-Only Demo Credentials

> **Warning:** Never seed or use these credentials in production.

| Role | Email | Password |
| --- | --- | --- |
| HR Admin | `hr@leaveflow.com` | `LeaveFlow@123` |
| Manager (Engineering) | `manager@leaveflow.com` | `LeaveFlow@123` |
| Manager (Product) | `priya.nair@leaveflow.com` | `LeaveFlow@123` |
| Employee (Engineering) | `employee@leaveflow.com` | `LeaveFlow@123` |

*(Additional seeded employees: `sofia.rodriguez@leaveflow.com`, `daniel.okafor@leaveflow.com`, `kiran.rao@leaveflow.com`, `hannah.kim@leaveflow.com`, `lucas.patel@leaveflow.com` — same demo password.)*

## API Endpoints Summary (`/api/v1`)

- **Auth:** `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`
- **Employees:** `GET /employees/me`, `GET /employees`, `POST /employees`, `GET /employees/{id}`, `PATCH /employees/{id}`
- **Leave Types:** `GET /leave-types`, `POST /leave-types`, `PATCH /leave-types/{id}`
- **Balances:** `GET /balances/me`, `GET /balances/{employee_id}`, `PUT /balances/{employee_id}`
- **Leaves:** `POST /leaves`, `GET /leaves/me`, `GET /leaves/team`, `GET /leaves`, `GET /leaves/{id}`, `PATCH /leaves/{id}/approve`, `PATCH /leaves/{id}/reject`, `PATCH /leaves/{id}/cancel`
- **Dashboard:** `GET /dashboard/employee`, `GET /dashboard/manager`, `GET /dashboard/hr`
- **System:** `GET /api/health`

## Testing & Verification

### Backend Tests (Pytest)

```bash
cd backend
# Unit tests run standalone (no database required):
pytest tests -v

# Live MongoDB integration tests run against a temporary isolated DB
# (leaveflow_test_<uuid>, automatically dropped after tests):
TEST_MONGODB_URI="<your-atlas-uri>" pytest tests -v
```

### Frontend Lint & Production Build

```bash
cd frontend
npm run lint
npm run build
```

## Deployment Notes (Optional)

- **Backend (Render):** Root directory `backend`; build command `pip install -r requirements.txt`; start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Configure `MONGODB_URI`, `DATABASE_NAME`, `JWT_SECRET`, `FRONTEND_URL` (your exact Vercel URL, e.g. `https://leaveflow.vercel.app`), and `ENVIRONMENT=production` (enables `SameSite=None; Secure` cookies for cross-origin HTTPS sessions). See [backend/render.yaml](backend/render.yaml).
- **Frontend (Vercel):**
  1. Import the repository and set **Root Directory** to `frontend`.
  2. Framework preset (`Vite`), install/build commands (`npm install` / `npm run build`), output directory (`dist`), SPA rewrites, security headers, and asset caching are pre-configured in [frontend/vercel.json](frontend/vercel.json).
  3. Add Environment Variables from [frontend/.env.production.example](frontend/.env.production.example):
     - `VITE_API_BASE_URL` — your deployed backend URL ending in `/api/v1` (no trailing slash).
     - `VITE_SHOW_DEMO_ACCOUNTS` — `true` (default) for demo autofill cards on login, or `false` to hide them.
  4. Redeploy after adding or updating `VITE_*` variables (they are embedded at build time).

## Known Limitations

- Public holidays are not excluded in the MVP working-day calculation (only Saturdays and Sundays are excluded).
- Cross-calendar-year leave requests are rejected and must be submitted as separate requests per calendar year.
- No email/push notifications or file attachments (e.g. medical certificates) in the MVP.
- Pending requests do not permanently reserve/deduct balance; available balance is re-validated atomically during approval inside a MongoDB transaction.

## Future Enhancements

- Configurable regional public holiday calendars per department/location.
- Half-day leave requests and automated monthly accrual jobs.
- Email/Slack notifications on submission, approval, and rejection.
- Exportable CSV/PDF leave utilization reports and team calendar timeline.
- Refresh token rotation and audit-log history collection.
