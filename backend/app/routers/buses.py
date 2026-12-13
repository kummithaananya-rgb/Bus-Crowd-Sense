from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.transport import Bus, Route
from app.schemas.transport import BusCreate, BusInfo, BusUpdate
from app.services.prediction import parse_time_to_minutes

router = APIRouter(prefix="/buses", tags=["buses"])


def get_bus_or_404(session: Session, bus_id: str) -> Bus:
    bus = session.get(Bus, bus_id)
    if bus is None:
        raise HTTPException(status_code=404, detail="Bus not found.")
    return bus


def ensure_route_exists(session: Session, route_id: str) -> None:
    if session.get(Route, route_id) is None:
        raise HTTPException(status_code=404, detail="Route not found.")


def ensure_vehicle_registration_available(
    session: Session,
    registration: str,
    exclude_bus_id: str | None = None,
) -> None:
    query = select(Bus.id).where(
        func.lower(Bus.vehicle_registration) == registration.lower()
    )
    if exclude_bus_id is not None:
        query = query.where(Bus.id != exclude_bus_id)
    if session.scalar(query.limit(1)) is not None:
        raise HTTPException(
            status_code=409,
            detail="A bus with this vehicle registration already exists.",
        )


@router.get("", response_model=list[BusInfo])
def list_buses(session: Session = Depends(get_db)) -> list[Bus]:
    return list(session.scalars(select(Bus).order_by(Bus.departure_minutes, Bus.id)))


@router.post("", response_model=BusInfo, status_code=status.HTTP_201_CREATED)
def create_bus(payload: BusCreate, session: Session = Depends(get_db)) -> Bus:
    ensure_route_exists(session, payload.route_id)
    ensure_vehicle_registration_available(session, payload.vehicle_registration)
    bus = Bus(
        id=f"bus-{uuid4().hex}",
        **payload.model_dump(),
        departure_minutes=parse_time_to_minutes(payload.departure_time),
    )
    session.add(bus)
    try:
        session.commit()
    except IntegrityError as exc:
        session.rollback()
        raise HTTPException(
            status_code=409,
            detail=(
                "A bus with this number already exists or another database "
                "integrity constraint was violated."
            ),
        ) from exc
    session.refresh(bus)
    return bus


@router.get("/{bus_id}", response_model=BusInfo)
def get_bus(bus_id: str, session: Session = Depends(get_db)) -> Bus:
    return get_bus_or_404(session, bus_id)


@router.patch("/{bus_id}", response_model=BusInfo)
def update_bus(
    bus_id: str,
    payload: BusUpdate,
    session: Session = Depends(get_db),
) -> Bus:
    bus = get_bus_or_404(session, bus_id)
    updates = payload.model_dump(exclude_unset=True)
    if updates.get("route_id"):
        ensure_route_exists(session, updates["route_id"])
    if "vehicle_registration" in updates:
        ensure_vehicle_registration_available(
            session,
            updates["vehicle_registration"],
            exclude_bus_id=bus.id,
        )
    if "departure_time" in updates:
        bus.departure_minutes = parse_time_to_minutes(updates["departure_time"])
    for field, value in updates.items():
        setattr(bus, field, value)
    if bus.current_passengers > bus.capacity:
        raise HTTPException(
            status_code=422,
            detail="Passenger count cannot exceed bus capacity.",
        )
    try:
        session.commit()
    except IntegrityError as exc:
        session.rollback()
        raise HTTPException(
            status_code=409,
            detail=(
                "A bus with this number already exists or another database "
                "integrity constraint was violated."
            ),
        ) from exc
    session.refresh(bus)
    return bus


@router.delete("/{bus_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_bus(bus_id: str, session: Session = Depends(get_db)) -> Response:
    bus = get_bus_or_404(session, bus_id)
    session.delete(bus)
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
