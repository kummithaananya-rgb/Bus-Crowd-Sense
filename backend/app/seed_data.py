import argparse
from datetime import date
from math import floor
from struct import pack
from typing import TypeVar

from sqlalchemy import Float, inspect, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database import SessionLocal, engine
from app.models import Bus, HistoricalRecord, Route


EXPECTED_COUNTS = {
    "routes": 5,
    "buses": 12,
    "historical_records": 84,
}

DAY_OF_WEEK_FACTORS = {
    "Monday": 1.06,
    "Tuesday": 1.02,
    "Wednesday": 0.98,
    "Thursday": 1.0,
    "Friday": 0.94,
    "Saturday": 0.56,
    "Sunday": 0.25,
}

WEEKDAY_NAMES = (
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
)

HISTORICAL_DATES = (
    date(2026, 11, 30),
    date(2026, 12, 1),
    date(2026, 12, 2),
    date(2026, 12, 3),
    date(2026, 12, 4),
    date(2026, 12, 5),
    date(2026, 12, 6),
)

ModelT = TypeVar("ModelT", Route, Bus, HistoricalRecord)


class SeedConflictError(Exception):
    """Raised when an existing primary-key record differs from the seed."""


class SeedDatabaseError(Exception):
    """Raised with a credential-safe message for database failures."""


def _parse_time_to_minutes(time_label: str) -> int:
    time_part, period = time_label.strip().upper().split()
    hour_text, minute_text = time_part.split(":")
    hours = int(hour_text)
    minutes = int(minute_text)
    if period == "PM" and hours != 12:
        hours += 12
    elif period == "AM" and hours == 12:
        hours = 0
    return hours * 60 + minutes


def _js_round(value: float) -> int:
    return floor(value + 0.5)


def _occupancy_percent(passengers: int, capacity: int) -> int:
    if capacity <= 0:
        return 0
    clamped_passengers = max(0, min(passengers, capacity))
    return _js_round(clamped_passengers / capacity * 100)


def _build_routes() -> list[Route]:
    return [
        Route(
            id="route-hebbal",
            code="R-01",
            name="College – Hebbal",
            origin="College Main Campus",
            destination="Hebbal Flyover",
            stops=[
                "College Gate",
                "Yelahanka New Town",
                "Sahakara Nagar",
                "Kodigehalli",
                "Hebbal",
            ],
            distance_km=18.4,
            estimated_minutes=42,
            active=True,
        ),
        Route(
            id="route-yelahanka",
            code="R-02",
            name="College – Yelahanka",
            origin="College Main Campus",
            destination="Yelahanka Old Town",
            stops=[
                "College Gate",
                "Bagalur Cross",
                "BSF Campus",
                "Yelahanka Satellite Town",
            ],
            distance_km=12.6,
            estimated_minutes=28,
            active=True,
        ),
        Route(
            id="route-majestic",
            code="R-03",
            name="College – Majestic",
            origin="College Main Campus",
            destination="Kempegowda Bus Station (Majestic)",
            stops=[
                "College Gate",
                "Hebbal",
                "Mekhri Circle",
                "Palace Grounds",
                "Malleshwaram",
                "Majestic",
            ],
            distance_km=24.8,
            estimated_minutes=58,
            active=True,
        ),
        Route(
            id="route-ecity",
            code="R-04",
            name="College – Electronic City",
            origin="College Main Campus",
            destination="Electronic City Phase 1",
            stops=[
                "College Gate",
                "Outer Ring Road",
                "Marathahalli",
                "Silk Board",
                "Electronic City",
            ],
            distance_km=36.2,
            estimated_minutes=75,
            active=True,
        ),
        Route(
            id="route-krpuram",
            code="R-05",
            name="College – KR Puram",
            origin="College Main Campus",
            destination="KR Puram Railway Station",
            stops=[
                "College Gate",
                "Hennur Cross",
                "Kalyan Nagar",
                "Ramamurthy Nagar",
                "KR Puram",
            ],
            distance_km=21.5,
            estimated_minutes=48,
            active=True,
        ),
    ]


def _build_buses() -> list[Bus]:
    source_buses = (
        (
            "bus-01",
            "Bus 01",
            "route-hebbal",
            "07:45 AM",
            44,
            50,
            "Ramesh Gowda",
            "KA-01-F-4821",
            "Primary morning Hebbal express",
        ),
        (
            "bus-02",
            "Bus 02",
            "route-yelahanka",
            "08:00 AM",
            31,
            50,
            "Mahesh Kumar",
            "KA-01-F-4822",
            "Via Yelahanka New Town",
        ),
        (
            "bus-03",
            "Bus 03",
            "route-majestic",
            "07:30 AM",
            48,
            50,
            "Suresh Babu",
            "KA-01-F-4823",
            "High-demand city center shuttle",
        ),
        (
            "bus-04",
            "Bus 04",
            "route-ecity",
            "07:15 AM",
            38,
            45,
            "Venkatesh Rao",
            "KA-01-F-4824",
            "Outer Ring Road express",
        ),
        (
            "bus-05",
            "Bus 05",
            "route-krpuram",
            "08:00 AM",
            19,
            50,
            "Prakash Nair",
            "KA-01-F-4825",
            "Second morning KR Puram service",
        ),
        (
            "bus-06",
            "Bus 06",
            "route-hebbal",
            "07:45 AM",
            27,
            50,
            "Anand Murthy",
            "KA-01-F-4826",
            "Parallel Hebbal relief coach",
        ),
        (
            "bus-07",
            "Bus 07",
            "route-hebbal",
            "08:00 AM",
            16,
            50,
            "Kiran Shetty",
            "KA-01-F-4827",
            "Late morning Hebbal departure",
        ),
        (
            "bus-08",
            "Bus 08",
            "route-majestic",
            "07:45 AM",
            31,
            50,
            "Naveen Kulkarni",
            "KA-01-F-4828",
            "Via Mekhri Circle",
        ),
        (
            "bus-09",
            "Bus 09",
            "route-majestic",
            "08:00 AM",
            17,
            50,
            "Shiva Prasad",
            "KA-01-F-4829",
            "Spacious late-slot Majestic coach",
        ),
        (
            "bus-10",
            "Bus 10",
            "route-yelahanka",
            "08:15 AM",
            14,
            45,
            "Harish Reddy",
            "KA-01-F-4830",
            "Short-haul Yelahanka loop",
        ),
        (
            "bus-11",
            "Bus 11",
            "route-ecity",
            "07:30 AM",
            18,
            45,
            "Lokesh Verma",
            "KA-01-F-4831",
            "Second Electronic City shuttle",
        ),
        (
            "bus-12",
            "Bus 12",
            "route-krpuram",
            "07:45 AM",
            41,
            50,
            "Manjunath Hegde",
            "KA-01-F-4832",
            "Peak hour KR Puram express",
        ),
    )
    return [
        Bus(
            id=bus_id,
            bus_number=bus_number,
            route_id=route_id,
            departure_time=departure_time,
            departure_minutes=_parse_time_to_minutes(departure_time),
            current_passengers=current_passengers,
            capacity=capacity,
            driver_name=driver_name,
            vehicle_registration=vehicle_registration,
            notes=notes,
        )
        for (
            bus_id,
            bus_number,
            route_id,
            departure_time,
            current_passengers,
            capacity,
            driver_name,
            vehicle_registration,
            notes,
        ) in source_buses
    ]


def _build_historical_records(
    buses: list[Bus],
    routes: list[Route],
) -> list[HistoricalRecord]:
    routes_by_id = {route.id: route for route in routes}
    records: list[HistoricalRecord] = []

    for day_index, travel_date in enumerate(HISTORICAL_DATES):
        day_of_week = WEEKDAY_NAMES[travel_date.weekday()]
        day_factor = DAY_OF_WEEK_FACTORS[day_of_week]

        for bus_index, bus in enumerate(buses):
            route = routes_by_id.get(bus.route_id)
            if route is None:
                raise ValueError(f"Bus {bus.id!r} references an unknown route.")

            jitter = ((day_index * 7 + bus_index * 3) % 7) - 3
            expected_passengers = _js_round(
                bus.current_passengers * day_factor + jitter
            )
            passenger_count = max(4, min(bus.capacity, expected_passengers))

            records.append(
                HistoricalRecord(
                    id=f"hist-{travel_date.isoformat()}-{bus.id}",
                    date=travel_date,
                    day_of_week=day_of_week,
                    bus_id=bus.id,
                    bus_number=bus.bus_number,
                    route_id=bus.route_id,
                    route_name=route.name,
                    departure_time=bus.departure_time,
                    passenger_count=passenger_count,
                    capacity=bus.capacity,
                    occupancy_percent=_occupancy_percent(
                        passenger_count,
                        bus.capacity,
                    ),
                )
            )

    return records


def _build_seed_records() -> tuple[list[Route], list[Bus], list[HistoricalRecord]]:
    routes = _build_routes()
    buses = _build_buses()
    historical_records = _build_historical_records(buses, routes)
    actual_counts = {
        "routes": len(routes),
        "buses": len(buses),
        "historical_records": len(historical_records),
    }
    if actual_counts != EXPECTED_COUNTS:
        raise ValueError("Seed data totals do not match the expected source totals.")
    return routes, buses, historical_records


def _values_match(existing: ModelT, candidate: ModelT) -> tuple[bool, list[str]]:
    differing_fields: list[str] = []
    for attribute in inspect(type(candidate)).column_attrs:
        field_name = attribute.key
        existing_value = getattr(existing, field_name)
        candidate_value = getattr(candidate, field_name)
        if isinstance(attribute.columns[0].type, Float):
            matches = pack("!f", existing_value) == pack("!f", candidate_value)
        else:
            matches = existing_value == candidate_value
        if not matches:
            differing_fields.append(field_name)
    return not differing_fields, differing_fields


def _plan_records(
    session: Session,
    model: type[ModelT],
    candidates: list[ModelT],
) -> tuple[list[ModelT], int, list[str]]:
    candidate_ids = [record.id for record in candidates]
    existing_rows = session.scalars(
        select(model).where(model.id.in_(candidate_ids))
    ).all()
    existing_by_id = {record.id: record for record in existing_rows}

    missing: list[ModelT] = []
    skipped = 0
    conflicts: list[str] = []

    for candidate in candidates:
        existing = existing_by_id.get(candidate.id)
        if existing is None:
            missing.append(candidate)
            continue

        matches, differing_fields = _values_match(existing, candidate)
        if matches:
            skipped += 1
        else:
            conflicts.append(
                f"{model.__tablename__} ID {candidate.id!r} differs in "
                f"fields: {', '.join(differing_fields)}"
            )

    return missing, skipped, conflicts


def _run_seed(
    routes: list[Route],
    buses: list[Bus],
    historical_records: list[HistoricalRecord],
    apply_changes: bool,
) -> dict[str, tuple[int, int, int]]:
    if engine is None:
        raise SeedDatabaseError(
            "Database engine is not configured. Check the backend configuration."
        )

    session = SessionLocal()
    try:
        session.begin()
        plans = [
            ("routes", Route, routes),
            ("buses", Bus, buses),
            ("historical_records", HistoricalRecord, historical_records),
        ]
        results: dict[str, tuple[list[ModelT], int, list[str]]] = {}
        all_conflicts: list[str] = []

        for table_name, model, candidates in plans:
            missing, skipped, conflicts = _plan_records(
                session,
                model,
                candidates,
            )
            results[table_name] = (missing, skipped, conflicts)
            all_conflicts.extend(conflicts)

        if all_conflicts:
            raise SeedConflictError("; ".join(all_conflicts))

        if apply_changes:
            for table_name, _model, _candidates in plans:
                missing, _skipped, _conflicts = results[table_name]
                if missing:
                    session.add_all(missing)
                    session.flush()
            session.commit()
        else:
            session.rollback()

        return {
            table_name: (
                len(results[table_name][0]) if apply_changes else 0,
                results[table_name][1],
                len(results[table_name][0]),
            )
            for table_name, _model, _candidates in plans
        }
    except SeedConflictError:
        session.rollback()
        raise
    except SQLAlchemyError:
        session.rollback()
        raise SeedDatabaseError(
            "Database operation failed. Verify MySQL availability, existing "
            "tables, and database permissions. Credentials are not displayed."
        ) from None
    finally:
        session.close()


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Safely seed the existing CrowdSense sample records."
    )
    parser.add_argument(
        "--apply",
        action="store_true",
        help="commit missing records; without this flag, the run is a dry run",
    )
    args = parser.parse_args()

    try:
        routes, buses, historical_records = _build_seed_records()
        results = _run_seed(
            routes,
            buses,
            historical_records,
            apply_changes=args.apply,
        )
    except SeedConflictError as exc:
        print(f"Seed aborted due to conflicting existing records: {exc}")
        print("No changes were committed.")
        return 1
    except SeedDatabaseError as exc:
        print(str(exc))
        return 1

    if args.apply:
        print("Apply complete.")
    else:
        print("Dry run complete; no changes were committed.")

    for table_name, (inserted, skipped, would_insert) in results.items():
        expected = EXPECTED_COUNTS[table_name]
        if args.apply:
            print(
                f"{table_name}: inserted={inserted}, skipped={skipped}, "
                f"expected={expected}"
            )
        else:
            print(
                f"{table_name}: inserted={inserted}, skipped={skipped}, "
                f"would_insert={would_insert}, expected={expected}"
            )

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
