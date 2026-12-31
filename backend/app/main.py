"""FastAPI entrypoint for LeaveFlow API."""
from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pymongo.errors import PyMongoError

from app.config import get_settings
from app.database import mongo_manager
from app.routers import auth, balances, dashboard, employees, leave_types, leaves
from app.utils.exceptions import AppError

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    if settings.mongodb_uri:
        try:
            mongo_manager.connect()
        except Exception:
            logger.warning("Could not connect to MongoDB during startup. Check MONGODB_URI.")
    else:
        logger.warning("MONGODB_URI is not set. Database endpoints will fail until configured.")
    yield
    mongo_manager.disconnect()


settings = get_settings()

app = FastAPI(
    title="LeaveFlow API",
    description=(
        "Enterprise-style Employee Leave & Workforce Management REST API built with "
        "FastAPI, PyMongo, MongoDB Atlas, JWT authentication, and RBAC."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "X-CSRF-Token"],
)


# Exception handlers — never leak internal stack traces or secrets
@app.exception_handler(AppError)
async def app_error_handler(request: Request, exc: AppError):
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.message, "error_code": exc.error_code},
    )


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError):
    errors = exc.errors()
    if errors:
        first = errors[0]
        loc = ".".join(str(part) for part in first.get("loc", []) if part != "body")
        msg = first.get("msg", "Invalid input.")
        detail = f"{loc}: {msg}" if loc else msg
    else:
        detail = "Request validation failed."
    return JSONResponse(
        status_code=422,
        content={"detail": detail, "error_code": "VALIDATION_ERROR"},
    )


@app.exception_handler(PyMongoError)
async def pymongo_error_handler(request: Request, exc: PyMongoError):
    logger.exception("MongoDB operation error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=503,
        content={
            "detail": "Database service error. Please verify MongoDB connectivity and retry.",
            "error_code": "DATABASE_ERROR",
        },
    )


@app.exception_handler(RuntimeError)
async def runtime_error_handler(request: Request, exc: RuntimeError):
    logger.error("Runtime configuration error: %s", exc)
    return JSONResponse(
        status_code=503,
        content={"detail": str(exc), "error_code": "CONFIGURATION_ERROR"},
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected server error occurred.", "error_code": "INTERNAL_ERROR"},
    )


@app.get("/api/health", tags=["System"])
def health_check():
    db_connected = mongo_manager.ping()
    return {
        "status": "ok" if db_connected else "degraded",
        "service": "LeaveFlow API",
        "database_connected": db_connected,
        "environment": settings.environment,
    }


API_PREFIX = "/api/v1"
app.include_router(auth.router, prefix=API_PREFIX)
app.include_router(employees.router, prefix=API_PREFIX)
app.include_router(leave_types.router, prefix=API_PREFIX)
app.include_router(balances.router, prefix=API_PREFIX)
app.include_router(leaves.router, prefix=API_PREFIX)
app.include_router(dashboard.router, prefix=API_PREFIX)
