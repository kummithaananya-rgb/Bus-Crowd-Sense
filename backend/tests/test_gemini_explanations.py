import json
import unittest
from datetime import date
from types import SimpleNamespace
from unittest.mock import Mock, patch

from google.genai.errors import APIError
import httpx
from pydantic import SecretStr

from app.models.transport import Bus, Route
from app.schemas.transport import PredictionRequest
from app.services.gemini_explanations import (
    GeminiConfiguration,
    GeminiExplanationService,
    REQUEST_TIMEOUT_MS,
    _create_client,
)
from app.services.prediction import predict_bus_crowd
from app.services.recommendations import recommend_buses


MOCK_KEY = "test-only-gemini-secret"


class FakeClient:
    def __init__(self, response: object | None = None) -> None:
        self.models = SimpleNamespace(
            generate_content=Mock(return_value=response)
        )
        self.closed = False

    def __enter__(self) -> "FakeClient":
        return self

    def __exit__(self, *_: object) -> None:
        self.closed = True


def make_service(
    response: object | None = None,
    *,
    api_key: str | None = MOCK_KEY,
) -> tuple[GeminiExplanationService, FakeClient, Mock]:
    client = FakeClient(response)
    factory = Mock(return_value=client)
    service = GeminiExplanationService(
        configuration_provider=lambda: GeminiConfiguration(
            api_key=SecretStr(api_key) if api_key is not None else None,
            model="test-model",
        ),
        client_factory=factory,
    )
    return service, client, factory


class GeminiExplanationServiceTests(unittest.TestCase):
    def test_sdk_client_uses_bounded_timeout(self) -> None:
        with patch("google.genai.Client") as sdk_client:
            _create_client(MOCK_KEY)

        options = sdk_client.call_args.kwargs["http_options"]
        self.assertEqual(options.timeout, REQUEST_TIMEOUT_MS)
        self.assertEqual(options.retry_options.attempts, 1)

    def test_missing_key_returns_fallback_without_creating_client(self) -> None:
        service, _, factory = make_service(api_key=None)

        result = service.enhance_prediction_explanation(
            facts={"forecast_crowd_level": "moderate"},
            fallback="Deterministic explanation.",
        )

        self.assertEqual(result, "Deterministic explanation.")
        factory.assert_not_called()

    def test_successful_prediction_response_is_supplementary_only(self) -> None:
        service, client, factory = make_service(
            SimpleNamespace(text="Historical patterns support this outlook.")
        )

        result = service.enhance_prediction_explanation(
            facts={
                "weekday": "Monday",
                "forecast_crowd_level": "moderate",
                "trend": "steady",
            },
            fallback="Deterministic explanation.",
        )

        self.assertEqual(
            result,
            "Deterministic explanation. Historical patterns support this outlook.",
        )
        factory.assert_called_once_with(MOCK_KEY)
        client.models.generate_content.assert_called_once()
        self.assertTrue(client.closed)
        generation_args = client.models.generate_content.call_args.kwargs
        self.assertEqual(generation_args["config"].max_output_tokens, 128)
        prompt = generation_args["contents"]
        self.assertNotIn(MOCK_KEY, prompt)
        supplied_facts = prompt.split("Facts: ", maxsplit=1)[1]
        self.assertNotIn("driver_name", supplied_facts)
        self.assertNotIn("vehicle_registration", supplied_facts)

    def test_timeout_returns_fallback_and_does_not_log_secret(self) -> None:
        service, _, _ = make_service()
        service._client_factory.return_value.models.generate_content.side_effect = (
            httpx.TimeoutException(MOCK_KEY)
        )

        with self.assertLogs("app.services.gemini_explanations", level="WARNING") as logs:
            result = service.enhance_prediction_explanation(
                facts={"trend": "steady"},
                fallback="Deterministic explanation.",
            )

        self.assertEqual(result, "Deterministic explanation.")
        self.assertNotIn(MOCK_KEY, "\n".join(logs.output))

    def test_unexpected_factory_and_generation_errors_fall_back_safely(self) -> None:
        for failure_point in ("factory", "generation"):
            with self.subTest(failure_point=failure_point):
                service, _, _ = make_service()
                if failure_point == "factory":
                    service._client_factory.side_effect = RuntimeError(MOCK_KEY)
                else:
                    service._client_factory.return_value.models.generate_content.side_effect = (
                        RuntimeError(MOCK_KEY)
                    )

                with self.assertLogs(
                    "app.services.gemini_explanations",
                    level="WARNING",
                ) as logs:
                    result = service.enhance_prediction_explanation(
                        facts={"trend": "steady"},
                        fallback="Deterministic explanation.",
                    )

                self.assertEqual(result, "Deterministic explanation.")
                self.assertNotIn(MOCK_KEY, "\n".join(logs.output))

    def test_api_failure_returns_fallback_without_leaking_error_details(self) -> None:
        service, _, _ = make_service()
        service._client_factory.return_value.models.generate_content.side_effect = (
            APIError(503, {"error": {"message": MOCK_KEY}})
        )

        with self.assertLogs("app.services.gemini_explanations", level="WARNING") as logs:
            result = service.enhance_prediction_explanation(
                facts={"trend": "steady"},
                fallback="Deterministic explanation.",
            )

        self.assertEqual(result, "Deterministic explanation.")
        self.assertNotIn(MOCK_KEY, "\n".join(logs.output))

    def test_empty_invalid_or_secret_echoed_response_uses_fallback(self) -> None:
        for response_text in ("", '{"invalid": true}', f"The key is {MOCK_KEY}"):
            with self.subTest(response=response_text):
                service, _, _ = make_service(SimpleNamespace(text=response_text))
                result = service.enhance_prediction_explanation(
                    facts={"trend": "steady"},
                    fallback="Deterministic explanation.",
                )
                self.assertEqual(result, "Deterministic explanation.")
                self.assertNotIn(MOCK_KEY, result)

    def test_invalid_recommendation_json_uses_all_fallbacks(self) -> None:
        service, _, _ = make_service(
            SimpleNamespace(text=json.dumps({"notes": ["A note"]}))
        )
        fallbacks = ["First deterministic reason.", "Second deterministic reason."]

        result = service.enhance_recommendation_reasons(
            facts=[
                {
                    "forecast_crowd_level": "low",
                    "timing_fit": "close",
                    "seat_availability": "ample",
                },
                {
                    "forecast_crowd_level": "high",
                    "timing_fit": "near",
                    "seat_availability": "some",
                },
            ],
            fallbacks=fallbacks,
        )

        self.assertEqual(result, fallbacks)

    def test_recommendation_notes_are_batched_and_validated(self) -> None:
        service, client, _ = make_service()
        notes_by_level = {
            "low": "This option has a lower forecast crowd level.",
            "high": "This option still fits the requested time window.",
        }

        def make_batch_response(**kwargs: object) -> SimpleNamespace:
            prompt = kwargs["contents"]
            tokenized_facts = json.loads(
                prompt.split("Candidate facts: ", maxsplit=1)[1]
            )
            return SimpleNamespace(
                text=json.dumps(
                    {
                        "notes_by_token": {
                            token: notes_by_level[fact["forecast_crowd_level"]]
                            for token, fact in tokenized_facts.items()
                        }
                    }
                )
            )

        client.models.generate_content.side_effect = make_batch_response
        fallbacks = ["First reason.", "Second reason."]

        result = service.enhance_recommendation_reasons(
            facts=[
                {
                    "forecast_crowd_level": "low",
                    "timing_fit": "close",
                    "seat_availability": "ample",
                },
                {
                    "forecast_crowd_level": "high",
                    "timing_fit": "near",
                    "seat_availability": "some",
                },
            ],
            fallbacks=fallbacks,
        )

        self.assertEqual(
            result,
            [
                "First reason. This option has a lower forecast crowd level.",
                "Second reason. This option still fits the requested time window.",
            ],
        )
        client.models.generate_content.assert_called_once()
        call_args = client.models.generate_content.call_args.kwargs
        config = call_args["config"]
        self.assertEqual(config.max_output_tokens, 384)
        self.assertEqual(config.response_mime_type, "application/json")
        prompt = call_args["contents"]
        prompt_lower = prompt.casefold()
        for forbidden in (
            "is_recommended",
            "rank",
            "best",
            "ordered",
            "same order",
            "first candidate",
            "last candidate",
        ):
            self.assertNotIn(forbidden, prompt_lower)
        tokenized_facts = json.loads(prompt.split("Candidate facts: ", maxsplit=1)[1])
        self.assertTrue(all(len(token) == 32 for token in tokenized_facts))
        allowed_fact_fields = {
            "forecast_crowd_level",
            "timing_fit",
            "seat_availability",
        }
        self.assertTrue(
            all(set(fact) == allowed_fact_fields for fact in tokenized_facts.values())
        )

    def test_invalid_or_numeric_recommendation_note_falls_back(self) -> None:
        service, _, _ = make_service(
            SimpleNamespace(
                text=json.dumps({"notes": ["This has a 20 percent crowd level."]})
            )
        )

        result = service.enhance_recommendation_reasons(
            facts=[{"forecast_crowd_level": "low"}],
            fallbacks=["Deterministic reason."],
        )

        self.assertEqual(result, ["Deterministic reason."])

    def test_prediction_numeric_response_fields_do_not_change(self) -> None:
        route = make_route()
        bus = make_bus("bus-1", "08:00 AM", 480, passengers=24, capacity=50)
        request = PredictionRequest(
            route_id=route.id,
            bus_id=bus.id,
            travel_date=date(2026, 6, 1),
            departure_time="08:00 AM",
        )
        captured_facts: list[dict[str, str]] = []

        def keep_fallback(*, facts: dict[str, str], fallback: str) -> str:
            captured_facts.append(facts)
            return fallback

        def add_supplement(*, facts: dict[str, str], fallback: str) -> str:
            captured_facts.append(facts)
            return f"{fallback} Additional historical context is considered."

        with patch(
            "app.services.prediction.gemini_explanation_service."
            "enhance_prediction_explanation",
            side_effect=keep_fallback,
        ):
            deterministic = predict_bus_crowd(request, bus, route, [])
        with patch(
            "app.services.prediction.gemini_explanation_service."
            "enhance_prediction_explanation",
            side_effect=add_supplement,
        ):
            enhanced = predict_bus_crowd(request, bus, route, [])

        self.assertEqual(
            deterministic.model_dump(exclude={"explanation"}),
            enhanced.model_dump(exclude={"explanation"}),
        )
        self.assertNotIn(bus.bus_number, str(captured_facts))
        self.assertNotIn(bus.driver_name, str(captured_facts))
        self.assertNotIn(bus.vehicle_registration, str(captured_facts))

    def test_recommendation_order_and_scores_do_not_change(self) -> None:
        route = make_route()
        buses = [
            make_bus("bus-1", "08:00 AM", 480, passengers=25, capacity=50),
            make_bus("bus-2", "08:10 AM", 490, passengers=10, capacity=40),
        ]

        def keep_reasons(
            *, facts: list[dict[str, str]], fallbacks: list[str]
        ) -> list[str]:
            return fallbacks

        def enhance_reasons(
            *, facts: list[dict[str, str]], fallbacks: list[str]
        ) -> list[str]:
            return [f"{reason} Additional context." for reason in fallbacks]

        with (
            patch(
                "app.services.prediction.gemini_explanation_service."
                "enhance_prediction_explanation",
                side_effect=lambda *, facts, fallback: fallback,
            ) as prediction_call,
            patch(
                "app.services.recommendations.gemini_explanation_service."
                "enhance_recommendation_reasons",
                side_effect=keep_reasons,
            ) as fallback_call,
        ):
            deterministic = recommend_buses(
                route, route.id, "08:00 AM", date(2026, 6, 1), buses,
                {route.id: route}, [],
            )

        with (
            patch(
                "app.services.prediction.gemini_explanation_service."
                "enhance_prediction_explanation",
                side_effect=lambda *, facts, fallback: fallback,
            ),
            patch(
                "app.services.recommendations.gemini_explanation_service."
                "enhance_recommendation_reasons",
                side_effect=enhance_reasons,
            ) as enhanced_call,
        ):
            enhanced = recommend_buses(
                route, route.id, "08:00 AM", date(2026, 6, 1), buses,
                {route.id: route}, [],
            )

        summarize = lambda items: [
            (
                item.bus.id,
                item.predicted_passengers,
                item.predicted_occupancy_percent,
                item.available_seats_after_prediction,
                item.time_difference_minutes,
                item.is_recommended,
            )
            for item in items
        ]
        self.assertEqual(summarize(deterministic), summarize(enhanced))
        self.assertEqual(fallback_call.call_count, 1)
        prediction_call.assert_not_called()
        self.assertEqual(enhanced_call.call_count, 1)
        facts = enhanced_call.call_args.kwargs["facts"]
        self.assertEqual(len(facts), len(buses))
        self.assertTrue(
            all(
                set(fact)
                == {"forecast_crowd_level", "timing_fit", "seat_availability"}
                for fact in facts
            )
        )
        self.assertTrue(all(item.reason.endswith("Additional context.") for item in enhanced))


def make_route() -> Route:
    return Route(
        id="route-1",
        code="R1",
        name="Campus Loop",
        origin="North Gate",
        destination="College",
        stops=["North Gate", "College"],
        distance_km=5.0,
        estimated_minutes=20,
        active=True,
    )


def make_bus(
    bus_id: str,
    departure_time: str,
    departure_minutes: int,
    *,
    passengers: int,
    capacity: int,
) -> Bus:
    return Bus(
        id=bus_id,
        bus_number=f"Bus {bus_id}",
        route_id="route-1",
        departure_time=departure_time,
        departure_minutes=departure_minutes,
        current_passengers=passengers,
        capacity=capacity,
        driver_name="Private Test Driver",
        vehicle_registration="TEST-REG-123",
    )


if __name__ == "__main__":
    unittest.main()
