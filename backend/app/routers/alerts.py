from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.transport import AlertRead, Bus, Route
from app.schemas.transport import TransportAlert
from app.services.alerts import derive_fleet_alerts

router = APIRouter(prefix="/alerts", tags=["alerts"])


def current_alerts(session: Session) -> list[TransportAlert]:
    buses = list(session.scalars(select(Bus)))
    routes = list(session.scalars(select(Route)))
    read_ids = set(session.scalars(select(AlertRead.alert_id).where(AlertRead.read.is_(True))))
    return derive_fleet_alerts(
        buses,
        {route.id: route for route in routes},
        read_ids,
    )


@router.get("", response_model=list[TransportAlert])
def list_alerts(session: Session = Depends(get_db)) -> list[TransportAlert]:
    return current_alerts(session)


@router.patch("/{alert_id}/read", response_model=TransportAlert)
def mark_alert_read(
    alert_id: str,
    session: Session = Depends(get_db),
) -> TransportAlert:
    alert = next(
        (item for item in current_alerts(session) if item.id == alert_id),
        None,
    )
    if alert is None:
        raise HTTPException(status_code=404, detail="Active alert not found.")

    state = session.get(AlertRead, alert_id)
    if state is None:
        session.add(AlertRead(alert_id=alert_id, read=True))
    else:
        state.read = True
    session.commit()
    alert.read = True
    return alert


@router.post("/read-all", response_model=list[TransportAlert])
def mark_all_alerts_read(session: Session = Depends(get_db)) -> list[TransportAlert]:
    alerts = current_alerts(session)
    existing = set(
        session.scalars(select(AlertRead.alert_id).where(AlertRead.read.is_(True)))
    )
    for alert in alerts:
        if alert.id not in existing:
            session.add(AlertRead(alert_id=alert.id, read=True))
        alert.read = True
    session.commit()
    return alerts
