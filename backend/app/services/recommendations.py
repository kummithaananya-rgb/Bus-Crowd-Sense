from collections.abc import Sequence
from datetime import date

from app.models.transport import Bus, HistoricalRecord, Route
from app.schemas.transport import (
    PredictionRequest,
    RecommendationCandidate,
)
from app.services.gemini_explanations import gemini_explanation_service
from app.services.prediction import (
    calculate_occupancy,
    get_crowd_category,
    parse_time_to_minutes,
    predict_bus_crowd,
)


def recommend_buses(
    route: Route | None,
    route_id: str,
    departure_time: str,
    travel_date: date,
    buses: Sequence[Bus],
    routes_by_id: dict[str, Route],
    historical_records: Sequence[HistoricalRecord],
    max_window_minutes: int = 45,
) -> list[RecommendationCandidate]:
    if route is None:
        return []

    desired_minutes = parse_time_to_minutes(departure_time)
    compatible = [
        bus for bus in buses
        if bus.route_id == route_id
        and abs(bus.departure_minutes - desired_minutes) <= max_window_minutes
    ]
    candidates: list[RecommendationCandidate] = []

    for bus in compatible:
        prediction = predict_bus_crowd(
            PredictionRequest(
                route_id=route_id,
                bus_id=bus.id,
                travel_date=travel_date,
                departure_time=bus.departure_time,
            ),
            bus,
            routes_by_id.get(bus.route_id),
            historical_records,
            enhance_explanation=False,
        )
        current_occupancy = calculate_occupancy(bus.current_passengers, bus.capacity)
        candidates.append(
            RecommendationCandidate(
                bus=bus,
                route=route,
                current_occupancy_percent=current_occupancy,
                current_category=get_crowd_category(current_occupancy),
                predicted_passengers=prediction.predicted_passengers,
                predicted_occupancy_percent=prediction.predicted_occupancy_percent,
                predicted_category=prediction.predicted_category,
                available_seats_after_prediction=max(
                    0, bus.capacity - prediction.predicted_passengers
                ),
                time_difference_minutes=abs(bus.departure_minutes - desired_minutes),
                is_recommended=False,
                reason="",
            )
        )

    candidates.sort(
        key=lambda item: (
            item.predicted_occupancy_percent,
            item.time_difference_minutes,
            -item.available_seats_after_prediction,
        )
    )
    if not candidates:
        return candidates

    best = candidates[0]
    highest = candidates[-1]
    savings = highest.predicted_occupancy_percent - best.predicted_occupancy_percent
    for index, candidate in enumerate(candidates):
        if index == 0:
            comparison = (
                f" — {savings}% less crowded than {highest.bus.bus_number} "
                f"({highest.predicted_occupancy_percent}%)"
                if len(candidates) > 1 and savings > 0
                else ""
            )
            candidate.is_recommended = True
            candidate.reason = (
                f"Recommended because {candidate.bus.bus_number} has the lowest predicted "
                f"occupancy at {candidate.predicted_occupancy_percent}% "
                f"({candidate.available_seats_after_prediction} estimated open seats) "
                f"departing at {candidate.bus.departure_time}{comparison}."
            )
        else:
            candidate.reason = (
                f"Predicted {candidate.predicted_occupancy_percent}% occupancy "
                f"({candidate.predicted_passengers}/{candidate.bus.capacity} passengers) "
                f"at {candidate.bus.departure_time}."
            )

    def timing_fit(candidate: RecommendationCandidate) -> str:
        if candidate.time_difference_minutes <= 15:
            return "close to the requested departure"
        if candidate.time_difference_minutes <= 30:
            return "near the requested departure"
        return "within the acceptable departure window"

    def seat_availability(candidate: RecommendationCandidate) -> str:
        ratio = candidate.available_seats_after_prediction / candidate.bus.capacity
        if ratio >= 0.5:
            return "ample"
        if ratio >= 0.2:
            return "some"
        if ratio > 0:
            return "limited"
        return "none"

    enhanced_reasons = gemini_explanation_service.enhance_recommendation_reasons(
        facts=[
            {
                "forecast_crowd_level": candidate.predicted_category.value.lower(),
                "timing_fit": timing_fit(candidate),
                "seat_availability": seat_availability(candidate),
            }
            for candidate in candidates
        ],
        fallbacks=[candidate.reason for candidate in candidates],
    )
    for candidate, reason in zip(candidates, enhanced_reasons, strict=True):
        candidate.reason = reason
    return candidates
