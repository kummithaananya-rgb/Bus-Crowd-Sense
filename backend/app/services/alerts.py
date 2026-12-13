from collections.abc import Sequence

from app.models.transport import Bus, Route
from app.schemas.transport import AlertKind, AlertSeverity, CrowdCategory, TransportAlert
from app.services.prediction import calculate_occupancy, get_crowd_category


def derive_fleet_alerts(
    buses: Sequence[Bus],
    routes_by_id: dict[str, Route],
    read_alert_ids: set[str],
) -> list[TransportAlert]:
    alerts: list[TransportAlert] = []
    for bus in buses:
        route = routes_by_id.get(bus.route_id)
        if route is None:
            continue

        occupancy = calculate_occupancy(bus.current_passengers, bus.capacity)
        category = get_crowd_category(occupancy)
        alternatives = sorted(
            [
                (
                    other,
                    calculate_occupancy(other.current_passengers, other.capacity),
                )
                for other in buses
                if other.route_id == bus.route_id and other.id != bus.id
            ],
            key=lambda item: item[1],
        )
        best_alternative = alternatives[0] if alternatives else None
        has_better_alternative = (
            best_alternative is not None
            and best_alternative[1] <= 65
            and occupancy - best_alternative[1] >= 20
        )

        if category in (CrowdCategory.FULL, CrowdCategory.HIGH):
            if category == CrowdCategory.FULL:
                alert_id = f"alert-full-{bus.id}-{occupancy}"
                alternative_text = (
                    f" Consider {best_alternative[0].bus_number} "
                    f"({best_alternative[0].departure_time}) currently at "
                    f"{best_alternative[1]}%."
                    if has_better_alternative and best_alternative
                    else ""
                )
                alerts.append(
                    TransportAlert(
                        id=alert_id,
                        kind=AlertKind.FULL_CAPACITY,
                        severity=AlertSeverity.critical,
                        title=f"{bus.bus_number} is at Full Capacity ({occupancy}%)",
                        message=(
                            f"{bus.bus_number} on {route.name} ({bus.departure_time}) has "
                            f"{bus.current_passengers}/{bus.capacity} passengers seated."
                            f"{alternative_text}"
                        ),
                        bus_id=bus.id,
                        bus_number=bus.bus_number,
                        route_name=route.name,
                        occupancy_percent=occupancy,
                        alternative_bus_number=(
                            best_alternative[0].bus_number
                            if has_better_alternative and best_alternative
                            else None
                        ),
                        timestamp=f"Scheduled {bus.departure_time}",
                        read=alert_id in read_alert_ids,
                    )
                )
            else:
                alert_id = f"alert-high-{bus.id}-{occupancy}"
                alerts.append(
                    TransportAlert(
                        id=alert_id,
                        kind=AlertKind.HIGH_OCCUPANCY,
                        severity=AlertSeverity.warning,
                        title=f"{bus.bus_number} Approaching Capacity ({occupancy}%)",
                        message=(
                            f"{bus.bus_number} serving {route.name} ({bus.departure_time}) "
                            f"reached {bus.current_passengers}/{bus.capacity} passengers."
                        ),
                        bus_id=bus.id,
                        bus_number=bus.bus_number,
                        route_name=route.name,
                        occupancy_percent=occupancy,
                        alternative_bus_number=(
                            best_alternative[0].bus_number
                            if has_better_alternative and best_alternative
                            else None
                        ),
                        timestamp=f"Scheduled {bus.departure_time}",
                        read=alert_id in read_alert_ids,
                    )
                )

        if (
            category in (CrowdCategory.FULL, CrowdCategory.HIGH)
            and has_better_alternative
            and best_alternative
        ):
            alternative_bus, alternative_occupancy = best_alternative
            alert_id = (
                f"alert-alt-{bus.id}-to-{alternative_bus.id}-{alternative_occupancy}"
            )
            alerts.append(
                TransportAlert(
                    id=alert_id,
                    kind=AlertKind.ALTERNATIVE_AVAILABLE,
                    severity=AlertSeverity.info,
                    title=f"Less Crowded Alternative on {route.name}",
                    message=(
                        f"{alternative_bus.bus_number} ({alternative_bus.departure_time}) "
                        f"is at {alternative_occupancy}% occupancy "
                        f"({alternative_bus.current_passengers}/{alternative_bus.capacity} "
                        f"seats), saving {occupancy - alternative_occupancy}% crowd load "
                        f"compared to {bus.bus_number}."
                    ),
                    bus_id=alternative_bus.id,
                    bus_number=alternative_bus.bus_number,
                    route_name=route.name,
                    occupancy_percent=alternative_occupancy,
                    alternative_bus_number=alternative_bus.bus_number,
                    timestamp=f"Alternative · {alternative_bus.departure_time}",
                    read=alert_id in read_alert_ids,
                )
            )

    severity_rank = {
        AlertSeverity.critical: 0,
        AlertSeverity.warning: 1,
        AlertSeverity.info: 2,
    }
    return sorted(alerts, key=lambda alert: severity_rank[alert.severity])
