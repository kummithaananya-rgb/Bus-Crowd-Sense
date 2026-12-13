import re
from datetime import date
from enum import Enum
from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from pydantic.json_schema import SkipJsonSchema


def to_camel(value: str) -> str:
    first, *rest = value.split("_")
    return first + "".join(part.capitalize() for part in rest)


def validate_time_label(value: str) -> str:
    if not re.fullmatch(r"\d{1,2}:\d{2} (AM|PM)", value):
        raise ValueError("Use a time such as '07:45 AM'.")
    hours, minutes = value[:5].split(":")
    if not 1 <= int(hours) <= 12 or not 0 <= int(minutes) <= 59:
        raise ValueError("Departure time is not valid.")
    return value


def reject_explicit_null(value: Any) -> Any:
    if value is None:
        raise ValueError("This field cannot be null.")
    return value


class TransportSchema(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        from_attributes=True,
        populate_by_name=True,
    )


class CrowdCategory(str, Enum):
    LOW = "LOW"
    MODERATE = "MODERATE"
    HIGH = "HIGH"
    FULL = "FULL"


class UserRole(str, Enum):
    student = "student"
    admin = "admin"


class PageId(str, Enum):
    dashboard = "dashboard"
    monitor = "monitor"
    prediction = "prediction"
    recommendation = "recommendation"
    analytics = "analytics"
    management = "management"
    alerts = "alerts"


class AlertSeverity(str, Enum):
    info = "info"
    warning = "warning"
    critical = "critical"


class AlertKind(str, Enum):
    HIGH_OCCUPANCY = "HIGH_OCCUPANCY"
    FULL_CAPACITY = "FULL_CAPACITY"
    ALTERNATIVE_AVAILABLE = "ALTERNATIVE_AVAILABLE"


class RouteInfo(TransportSchema):
    id: str
    code: str
    name: str
    origin: str
    destination: str
    stops: list[str]
    distance_km: float
    estimated_minutes: int
    active: bool


class RouteCreate(TransportSchema):
    code: Annotated[str, Field(min_length=1, max_length=32)]
    name: Annotated[str, Field(min_length=1, max_length=160)]
    origin: Annotated[str, Field(min_length=1, max_length=160)]
    destination: Annotated[str, Field(min_length=1, max_length=160)]
    stops: Annotated[list[str], Field(min_length=1)]
    distance_km: Annotated[float, Field(gt=0)]
    estimated_minutes: Annotated[int, Field(gt=0)]
    active: bool = True


class RouteUpdate(TransportSchema):
    code: Annotated[str, Field(min_length=1, max_length=32)] | SkipJsonSchema[None] = Field(
        default_factory=lambda: None
    )
    name: Annotated[str, Field(min_length=1, max_length=160)] | SkipJsonSchema[None] = Field(
        default_factory=lambda: None
    )
    origin: Annotated[str, Field(min_length=1, max_length=160)] | SkipJsonSchema[None] = Field(
        default_factory=lambda: None
    )
    destination: Annotated[str, Field(min_length=1, max_length=160)] | SkipJsonSchema[None] = Field(
        default_factory=lambda: None
    )
    stops: Annotated[list[str], Field(min_length=1)] | SkipJsonSchema[None] = Field(
        default_factory=lambda: None
    )
    distance_km: Annotated[float, Field(gt=0)] | SkipJsonSchema[None] = Field(default_factory=lambda: None)
    estimated_minutes: Annotated[int, Field(gt=0)] | SkipJsonSchema[None] = Field(default_factory=lambda: None)
    active: bool | SkipJsonSchema[None] = Field(default_factory=lambda: None)

    @field_validator(
        "code",
        "name",
        "origin",
        "destination",
        "stops",
        "distance_km",
        "estimated_minutes",
        "active",
        mode="before",
    )
    @classmethod
    def reject_null_fields(cls, value: Any) -> Any:
        return reject_explicit_null(value)


class BusInfo(TransportSchema):
    id: str
    bus_number: str
    route_id: str
    departure_time: str
    departure_minutes: int
    current_passengers: int
    capacity: int
    driver_name: str
    vehicle_registration: str
    notes: str | None = None


class BusFields(TransportSchema):
    bus_number: Annotated[str, Field(min_length=1, max_length=64)]
    route_id: Annotated[str, Field(min_length=1, max_length=64)]
    departure_time: str
    current_passengers: Annotated[int, Field(ge=0)]
    capacity: Annotated[int, Field(ge=10, le=100)]
    driver_name: Annotated[str, Field(min_length=1, max_length=160)]
    vehicle_registration: Annotated[str, Field(min_length=1, max_length=64)]
    notes: str | None = None

    @field_validator("departure_time")
    @classmethod
    def validate_departure_time(cls, value: str) -> str:
        return validate_time_label(value)

    @model_validator(mode="after")
    def validate_passenger_capacity(self) -> "BusFields":
        if self.current_passengers > self.capacity:
            raise ValueError("Passenger count cannot exceed bus capacity.")
        return self


class BusCreate(BusFields):
    pass


class BusUpdate(TransportSchema):
    bus_number: Annotated[str, Field(min_length=1, max_length=64)] | SkipJsonSchema[None] = Field(
        default_factory=lambda: None
    )
    route_id: Annotated[str, Field(min_length=1, max_length=64)] | SkipJsonSchema[None] = Field(
        default_factory=lambda: None
    )
    departure_time: str | SkipJsonSchema[None] = Field(default_factory=lambda: None)
    current_passengers: Annotated[int, Field(ge=0)] | SkipJsonSchema[None] = Field(default_factory=lambda: None)
    capacity: Annotated[int, Field(ge=10, le=100)] | SkipJsonSchema[None] = Field(default_factory=lambda: None)
    driver_name: Annotated[str, Field(min_length=1, max_length=160)] | SkipJsonSchema[None] = Field(
        default_factory=lambda: None
    )
    vehicle_registration: Annotated[str, Field(min_length=1, max_length=64)] | SkipJsonSchema[None] = Field(
        default_factory=lambda: None
    )
    notes: str | None = None

    @field_validator(
        "bus_number",
        "route_id",
        "departure_time",
        "current_passengers",
        "capacity",
        "driver_name",
        "vehicle_registration",
        mode="before",
    )
    @classmethod
    def reject_null_fields(cls, value: Any) -> Any:
        return reject_explicit_null(value)

    @field_validator("departure_time")
    @classmethod
    def validate_departure_time(cls, value: str | None) -> str | None:
        return validate_time_label(value) if value is not None else None


class PassengerCountUpdate(TransportSchema):
    current_passengers: Annotated[int, Field(ge=0)]


class HistoricalRecordInfo(TransportSchema):
    id: str
    date: date
    day_of_week: str
    bus_id: str
    bus_number: str
    route_id: str
    route_name: str
    departure_time: str
    passenger_count: int
    capacity: int
    occupancy_percent: int


class FleetSnapshot(TransportSchema):
    buses: list[BusInfo]
    routes: list[RouteInfo]
    historical_records: list[HistoricalRecordInfo]


class PredictionRequest(TransportSchema):
    route_id: str
    bus_id: str
    travel_date: date
    departure_time: str

    @field_validator("departure_time")
    @classmethod
    def validate_departure_time(cls, value: str) -> str:
        return validate_time_label(value)


class PredictionFactors(TransportSchema):
    historical_route_average: int
    day_of_week_factor: float
    time_slot_factor: float
    current_load_weight: float
    matched_sample_count: int


class PredictionResult(TransportSchema):
    bus_id: str
    bus_number: str
    route_id: str
    route_name: str
    travel_date: date
    day_of_week: str
    departure_time: str
    capacity: int
    current_passengers: int
    current_occupancy_percent: int
    predicted_passengers: int
    predicted_occupancy_percent: int
    predicted_category: CrowdCategory
    current_category: CrowdCategory
    confidence_label: str
    is_simulated: Literal[True]
    factors: PredictionFactors
    explanation: str


class RecommendationCandidate(TransportSchema):
    bus: BusInfo
    route: RouteInfo
    current_occupancy_percent: int
    current_category: CrowdCategory
    predicted_passengers: int
    predicted_occupancy_percent: int
    predicted_category: CrowdCategory
    available_seats_after_prediction: int
    time_difference_minutes: int
    is_recommended: bool
    reason: str


class TransportAlert(TransportSchema):
    id: str
    kind: AlertKind
    severity: AlertSeverity
    title: str
    message: str
    bus_id: str
    bus_number: str
    route_name: str
    occupancy_percent: int
    alternative_bus_number: str | None = None
    timestamp: str
    read: bool
