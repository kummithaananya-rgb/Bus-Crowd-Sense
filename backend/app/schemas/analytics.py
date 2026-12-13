from app.schemas.transport import TransportSchema


class RouteAnalytics(TransportSchema):
    route_id: str
    route_name: str
    bus_count: int
    passengers: int
    capacity: int
    average_occupancy: int


class WeeklyTrendPoint(TransportSchema):
    date: str
    label: str
    passengers: int
    occupancy: int


class HourlyDemandPoint(TransportSchema):
    hour_label: str
    average_occupancy: int
    passenger_volume: int


class AnalyticsSummary(TransportSchema):
    total_buses: int
    total_passengers: int
    total_capacity: int
    average_occupancy: int
    route_stats: list[RouteAnalytics]
    weekly_trend: list[WeeklyTrendPoint]
    hourly_demand: list[HourlyDemandPoint]
