from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.transport import Bus, HistoricalRecord, Route
from app.schemas.transport import RecommendationCandidate, validate_time_label
from app.services.recommendations import recommend_buses

router = APIRouter(prefix="/recommendations", tags=["recommendations"])


@router.get("", response_model=list[RecommendationCandidate])
def get_recommendations(
    route_id: str = Query(alias="routeId"),
    departure_time: str = Query(alias="departureTime"),
    travel_date: date = Query(alias="travelDate"),
    session: Session = Depends(get_db),
) -> list[RecommendationCandidate]:
    try:
        departure_time = validate_time_label(departure_time)
    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail=str(exc),
        ) from exc

    route = session.get(Route, route_id)
    buses = list(session.scalars(select(Bus)))
    routes = list(session.scalars(select(Route)))
    historical_records = list(session.scalars(select(HistoricalRecord)))
    return recommend_buses(
        route=route,
        route_id=route_id,
        departure_time=departure_time,
        travel_date=travel_date,
        buses=buses,
        routes_by_id={item.id: item for item in routes},
        historical_records=historical_records,
    )
