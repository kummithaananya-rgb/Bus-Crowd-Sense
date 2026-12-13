from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.transport import Bus, HistoricalRecord, Route
from app.schemas.analytics import AnalyticsSummary
from app.services.analytics import build_analytics

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("", response_model=AnalyticsSummary)
def get_analytics(session: Session = Depends(get_db)) -> AnalyticsSummary:
    buses = list(session.scalars(select(Bus)))
    routes = list(session.scalars(select(Route)))
    history = list(session.scalars(select(HistoricalRecord)))
    return build_analytics(buses, routes, history)
