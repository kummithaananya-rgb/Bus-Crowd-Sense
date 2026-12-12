from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.transport import Bus
from app.routers.buses import get_bus_or_404
from app.schemas.transport import BusInfo, PassengerCountUpdate

router = APIRouter(prefix="/passengers", tags=["passengers"])


@router.patch("/buses/{bus_id}/count", response_model=BusInfo)
def update_bus_passenger_count(
    bus_id: str,
    payload: PassengerCountUpdate,
    session: Session = Depends(get_db),
) -> Bus:
    bus = get_bus_or_404(session, bus_id)
    if payload.current_passengers > bus.capacity:
        raise HTTPException(
            status_code=422,
            detail="Passenger count cannot exceed bus capacity.",
        )
    bus.current_passengers = payload.current_passengers
    session.commit()
    session.refresh(bus)
    return bus
