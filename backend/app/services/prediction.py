from collections.abc import Sequence
from datetime import date
from math import floor

from fastapi import HTTPException, status

from app.models.transport import Bus, HistoricalRecord, Route
from app.schemas.transport import (
    CrowdCategory,
    PredictionFactors,
    PredictionRequest,
    PredictionResult,
)
from app.services.gemini_explanations import gemini_explanation_service

DAY_OF_WEEK_WEIGHTS = {
    "Monday": 1.08,
    "Tuesday": 1.04,
    "Wednesday": 1.0,
    "Thursday": 1.02,
    "Friday": 0.95,
    "Saturday": 0.62,
    "Sunday": 0.34,
}


def parse_time_to_minutes(time_label: str) -> int:
    time, period = time_label.split()
    hours, minutes = (int(part) for part in time.split(":"))
    if period == "PM" and hours != 12:
        hours += 12
    if period == "AM" and hours == 12:
        hours = 0
    return hours * 60 + minutes


def calculate_occupancy(passengers: int, capacity: int) -> int:
    return floor(passengers / capacity * 100 + 0.5) if capacity > 0 else 0


def get_crowd_category(occupancy: int) -> CrowdCategory:
    if occupancy < 40:
        return CrowdCategory.LOW
    if occupancy <= 75:
        return CrowdCategory.MODERATE
    if occupancy <= 90:
        return CrowdCategory.HIGH
    return CrowdCategory.FULL


def get_time_slot_factor(departure_minutes: int) -> float:
    if 435 <= departure_minutes <= 480:
        return 1.09
    if 480 < departure_minutes <= 525:
        return 0.92
    if 975 <= departure_minutes <= 1050:
        return 1.06
    return 0.85


def predict_bus_crowd(
    request: PredictionRequest,
    bus: Bus | None,
    route: Route | None,
    historical_records: Sequence[HistoricalRecord],
    *,
    enhance_explanation: bool = True,
) -> PredictionResult:
    if bus is None or route is None or bus.route_id != route.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="The requested bus or route was not found, or the bus is not assigned to that route.",
        )

    day_of_week = request.travel_date.strftime("%A")
    day_factor = DAY_OF_WEEK_WEIGHTS.get(day_of_week, 1.0)
    requested_minutes = parse_time_to_minutes(request.departure_time)
    time_slot_factor = get_time_slot_factor(requested_minutes)

    bus_history = [record for record in historical_records if record.bus_id == bus.id]
    route_history = [record for record in historical_records if record.route_id == route.id]
    matching_bus_history = [
        record for record in bus_history if record.day_of_week == day_of_week
    ]
    matching_route_history = [
        record for record in route_history if record.day_of_week == day_of_week
    ]

    if matching_bus_history:
        primary_pool = matching_bus_history
        history_description = (
            f"using {len(primary_pool)} same-weekday bus-level historical "
            f"{'record' if len(primary_pool) == 1 else 'records'}"
        )
    elif matching_route_history:
        primary_pool = matching_route_history
        history_description = (
            f"no same-weekday bus history was available; using "
            f"{len(primary_pool)} same-weekday route-level historical "
            f"{'record' if len(primary_pool) == 1 else 'records'}"
        )
    elif bus_history:
        primary_pool = bus_history
        history_description = (
            f"no same-weekday history was available; using "
            f"{len(primary_pool)} bus-level historical "
            f"{'record' if len(primary_pool) == 1 else 'records'} from other weekdays"
        )
    elif route_history:
        primary_pool = route_history
        history_description = (
            f"no same-weekday history was available; using "
            f"{len(primary_pool)} route-level historical "
            f"{'record' if len(primary_pool) == 1 else 'records'} from other weekdays"
        )
    else:
        primary_pool = []
        history_description = (
            "no historical records were available for this bus or route; "
            "using the current-load baseline"
        )

    current_occupancy = calculate_occupancy(bus.current_passengers, bus.capacity)
    historical_average = (
        sum(record.occupancy_percent for record in primary_pool) / len(primary_pool)
        if primary_pool
        else current_occupancy
    )
    baseline_label = "historical baseline" if primary_pool else "current-load baseline"
    weighted_baseline = historical_average * 0.65 + current_occupancy * 0.35
    adjusted_ratio = weighted_baseline / 100 * day_factor * time_slot_factor
    slot_shift = abs(bus.departure_minutes - requested_minutes)
    shift_damping = 0.9 if slot_shift > 30 else 0.95 if slot_shift > 15 else 1.0
    predicted_passengers = max(
        2,
        min(bus.capacity, floor(bus.capacity * adjusted_ratio * shift_damping + 0.5)),
    )
    predicted_occupancy = calculate_occupancy(predicted_passengers, bus.capacity)
    delta = predicted_occupancy - current_occupancy

    if delta > 4:
        trend = f"expected to rise by {delta}%"
        trend_direction = "increasing"
    elif delta < -4:
        trend = f"expected to ease by {abs(delta)}%"
        trend_direction = "decreasing"
    else:
        trend = "expected to remain steady near current levels"
        trend_direction = "steady"

    explanation = (
        f"For {route.name} ({day_of_week}), {history_description}. {bus.bus_number} uses a "
        f"{floor(historical_average + 0.5)}% {baseline_label}. The requested departure time "
        f"({request.departure_time}) is adjusted with a heuristic time-slot factor of "
        f"{time_slot_factor:.2f}x, along with a {day_of_week} demand multiplier of "
        f"{day_factor:.2f}x; occupancy is {trend} to {predicted_passengers}/{bus.capacity} seats "
        f"({predicted_occupancy}%)."
    )
    if requested_minutes < 12 * 60:
        departure_period = "morning"
    elif requested_minutes < 17 * 60:
        departure_period = "afternoon"
    elif requested_minutes < 21 * 60:
        departure_period = "evening"
    else:
        departure_period = "night"

    predicted_category = get_crowd_category(predicted_occupancy)
    current_category = get_crowd_category(current_occupancy)
    if enhance_explanation:
        explanation = gemini_explanation_service.enhance_prediction_explanation(
            facts={
                "weekday": day_of_week,
                "departure_period": departure_period,
                "forecast_crowd_level": predicted_category.value.lower(),
                "current_crowd_level": current_category.value.lower(),
                "trend": trend_direction,
                "data_basis": baseline_label,
                "historical_sample_strength": (
                    "none"
                    if not primary_pool
                    else "limited"
                    if len(primary_pool) < 3
                    else "multiple"
                ),
            },
            fallback=explanation,
        )

    return PredictionResult(
        bus_id=bus.id,
        bus_number=bus.bus_number,
        route_id=route.id,
        route_name=route.name,
        travel_date=request.travel_date,
        day_of_week=day_of_week,
        departure_time=request.departure_time,
        capacity=bus.capacity,
        current_passengers=bus.current_passengers,
        current_occupancy_percent=current_occupancy,
        predicted_passengers=predicted_passengers,
        predicted_occupancy_percent=predicted_occupancy,
        predicted_category=predicted_category,
        current_category=current_category,
        confidence_label=(
            "Simulated Pattern Match" if len(primary_pool) >= 3 else "Baseline Estimate"
        ),
        is_simulated=True,
        factors=PredictionFactors(
            historical_route_average=floor(historical_average + 0.5),
            day_of_week_factor=day_factor,
            time_slot_factor=time_slot_factor,
            current_load_weight=0.35,
            matched_sample_count=len(primary_pool),
        ),
        explanation=explanation,
    )
