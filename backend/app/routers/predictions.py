from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.transport import Bus, HistoricalRecord, Route
from app.schemas.transport import PredictionRequest, PredictionResult
from app.services.prediction import predict_bus_crowd

router = APIRouter(prefix="/predictions", tags=["predictions"])


@router.post("", response_model=PredictionResult)
def create_prediction(
    payload: PredictionRequest,
    session: Session = Depends(get_db),
) -> PredictionResult:
    bus = session.get(Bus, payload.bus_id)
    route = session.get(Route, payload.route_id)
    history = list(
        session.scalars(
            select(HistoricalRecord).where(
                (HistoricalRecord.bus_id == payload.bus_id)
                | (HistoricalRecord.route_id == payload.route_id)
            )
        )
    )
    return predict_bus_crowd(payload, bus, route, history)
