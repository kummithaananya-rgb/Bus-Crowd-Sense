from datetime import date

from sqlalchemy import Boolean, Date, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class Route(Base):
    __tablename__ = "routes"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    code: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(160), index=True)
    origin: Mapped[str] = mapped_column(String(160))
    destination: Mapped[str] = mapped_column(String(160))
    stops: Mapped[list[str]] = mapped_column(JSON)
    distance_km: Mapped[float] = mapped_column(Float)
    estimated_minutes: Mapped[int] = mapped_column(Integer)
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class Bus(Base):
    __tablename__ = "buses"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    bus_number: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    route_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("routes.id", ondelete="RESTRICT"), index=True
    )
    departure_time: Mapped[str] = mapped_column(String(16))
    departure_minutes: Mapped[int] = mapped_column(Integer)
    current_passengers: Mapped[int] = mapped_column(Integer)
    capacity: Mapped[int] = mapped_column(Integer)
    driver_name: Mapped[str] = mapped_column(String(160))
    vehicle_registration: Mapped[str] = mapped_column(String(64))
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)


class HistoricalRecord(Base):
    __tablename__ = "historical_records"

    id: Mapped[str] = mapped_column(String(96), primary_key=True)
    date: Mapped[date] = mapped_column(Date, index=True)
    day_of_week: Mapped[str] = mapped_column(String(16))
    bus_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("buses.id", ondelete="CASCADE"), index=True
    )
    bus_number: Mapped[str] = mapped_column(String(64))
    route_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("routes.id", ondelete="RESTRICT"), index=True
    )
    route_name: Mapped[str] = mapped_column(String(160))
    departure_time: Mapped[str] = mapped_column(String(16))
    passenger_count: Mapped[int] = mapped_column(Integer)
    capacity: Mapped[int] = mapped_column(Integer)
    occupancy_percent: Mapped[int] = mapped_column(Integer)


class AlertRead(Base):
    __tablename__ = "alert_reads"

    alert_id: Mapped[str] = mapped_column(String(160), primary_key=True)
    read: Mapped[bool] = mapped_column(Boolean, default=True)
