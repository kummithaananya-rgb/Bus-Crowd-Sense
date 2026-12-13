from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.transport import HistoricalRecord
from app.schemas.transport import HistoricalRecordInfo

router = APIRouter(prefix="/historical-records", tags=["historical records"])


@router.get("", response_model=list[HistoricalRecordInfo])
def list_historical_records(
    session: Session = Depends(get_db),
) -> list[HistoricalRecord]:
    statement = select(HistoricalRecord).order_by(
        HistoricalRecord.date,
        HistoricalRecord.bus_id,
    )
    return list(session.scalars(statement))
