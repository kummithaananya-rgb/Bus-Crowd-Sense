from collections import defaultdict
from collections.abc import Sequence

from app.models.transport import Bus, HistoricalRecord, Route
from app.schemas.analytics import (
    AnalyticsSummary,
    HourlyDemandPoint,
    RouteAnalytics,
    WeeklyTrendPoint,
)
from app.services.prediction import calculate_occupancy, parse_time_to_minutes


def build_analytics(
    buses: Sequence[Bus],
    routes: Sequence[Route],
    historical_records: Sequence[HistoricalRecord],
) -> AnalyticsSummary:
    total_passengers = sum(bus.current_passengers for bus in buses)
    total_capacity = sum(bus.capacity for bus in buses)

    route_stats = []
    for route in routes:
        assigned_buses = [bus for bus in buses if bus.route_id == route.id]
        passengers = sum(bus.current_passengers for bus in assigned_buses)
        capacity = sum(bus.capacity for bus in assigned_buses)
        route_stats.append(
            RouteAnalytics(
                route_id=route.id,
                route_name=route.name,
                bus_count=len(assigned_buses),
                passengers=passengers,
                capacity=capacity,
                average_occupancy=calculate_occupancy(passengers, capacity),
            )
        )

    daily: dict[str, list[int | str]] = {}
    hourly: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    for record in historical_records:
        date_key = record.date.isoformat()
        if date_key not in daily:
            daily[date_key] = [record.day_of_week[:3], 0, 0]
        daily[date_key][1] = int(daily[date_key][1]) + record.passenger_count
        daily[date_key][2] = int(daily[date_key][2]) + record.capacity
        hourly[record.departure_time][0] += record.passenger_count
        hourly[record.departure_time][1] += record.capacity

    weekly_trend = [
        WeeklyTrendPoint(
            date=date_key,
            label=str(values[0]),
            passengers=int(values[1]),
            occupancy=calculate_occupancy(int(values[1]), int(values[2])),
        )
        for date_key, values in sorted(daily.items())
    ]
    hourly_demand = [
        HourlyDemandPoint(
            hour_label=hour,
            average_occupancy=calculate_occupancy(values[0], values[1]),
            passenger_volume=values[0],
        )
        for hour, values in sorted(
            hourly.items(),
            key=lambda item: parse_time_to_minutes(item[0]),
        )
    ]

    return AnalyticsSummary(
        total_buses=len(buses),
        total_passengers=total_passengers,
        total_capacity=total_capacity,
        average_occupancy=calculate_occupancy(total_passengers, total_capacity),
        route_stats=route_stats,
        weekly_trend=weekly_trend,
        hourly_demand=hourly_demand,
    )
