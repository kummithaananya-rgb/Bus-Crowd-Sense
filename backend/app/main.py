from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.database import DatabaseUnavailableError, check_database_connection
from app.routers import (
    alerts,
    analytics,
    buses,
    historical_records,
    passengers,
    predictions,
    recommendations,
    routes,
)

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    description="Backend API for the CrowdSense college bus crowd monitoring system.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for api_router in (
    buses.router,
    routes.router,
    historical_records.router,
    passengers.router,
    predictions.router,
    recommendations.router,
    alerts.router,
    analytics.router,
):
    app.include_router(api_router, prefix=settings.api_v1_prefix)


@app.get("/health", tags=["health"], response_model=None)
def health_check() -> dict[str, str] | JSONResponse:
    try:
        check_database_connection()
    except DatabaseUnavailableError as exc:
        return JSONResponse(
            status_code=503,
            content={
                "status": "unhealthy",
                "database": "unavailable",
                "detail": str(exc),
            },
        )
    return {"status": "ok", "database": "connected"}
