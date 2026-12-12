import json
import logging
from collections.abc import Callable, Sequence
from contextlib import AbstractContextManager
from dataclasses import dataclass
from typing import Any
from uuid import uuid4

from pydantic import SecretStr

from app.core.config import get_settings

logger = logging.getLogger(__name__)

REQUEST_TIMEOUT_MS = 8_000
MAX_PREDICTION_OUTPUT_TOKENS = 128
MAX_RECOMMENDATION_OUTPUT_TOKENS = 384
MAX_RECOMMENDATION_ITEMS = 12
MAX_NOTE_LENGTH = 350
MAX_RESPONSE_LENGTH = 4_000
SENSITIVE_TERMS = (
    "driver name",
    "vehicle registration",
    "license plate",
    "bus number",
    "route id",
)


@dataclass(frozen=True)
class GeminiConfiguration:
    api_key: SecretStr | None
    model: str


def _load_configuration() -> GeminiConfiguration:
    settings = get_settings()
    return GeminiConfiguration(
        api_key=settings.gemini_api_key,
        model=settings.gemini_model,
    )


def _create_client(api_key: str) -> AbstractContextManager[Any]:
    from google import genai
    from google.genai import types

    return genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(
            timeout=REQUEST_TIMEOUT_MS,
            retry_options=types.HttpRetryOptions(attempts=1),
        ),
    )


class GeminiExplanationService:
    def __init__(
        self,
        configuration_provider: Callable[[], GeminiConfiguration] = _load_configuration,
        client_factory: Callable[[str], AbstractContextManager[Any]] = _create_client,
    ) -> None:
        self._configuration_provider = configuration_provider
        self._client_factory = client_factory

    def enhance_prediction_explanation(
        self,
        *,
        facts: dict[str, str],
        fallback: str,
    ) -> str:
        prompt = (
            "Write one brief supplementary explanation for a deterministic college bus "
            "crowd forecast using only the supplied facts. Do not recalculate, change, or "
            "contradict the forecast, crowd level, or trend. Do not include numbers, "
            "percentages, names, IDs, driver details, vehicle registrations, or claims "
            "about live sensors, traffic, maps, or navigation. Return plain text only.\n"
            f"Facts: {json.dumps(facts, sort_keys=True)}"
        )
        response = self._generate(
            prompt,
            max_output_tokens=MAX_PREDICTION_OUTPUT_TOKENS,
            json_response=False,
        )
        note = self._validated_note(response)
        if note is None:
            return fallback
        return f"{fallback} {note}"

    def enhance_recommendation_reasons(
        self,
        *,
        facts: Sequence[dict[str, str]],
        fallbacks: Sequence[str],
    ) -> list[str]:
        fallback_reasons = list(fallbacks)
        if (
            not facts
            or len(facts) != len(fallback_reasons)
            or len(facts) > MAX_RECOMMENDATION_ITEMS
        ):
            return fallback_reasons

        facts_by_token = {uuid4().hex: fact for fact in facts}
        prompt = (
            "Write one short supplementary note for each opaque token, using only the "
            "qualitative facts attached to that token. Do not include numbers, percentages, "
            "names, IDs, driver details, vehicle registrations, or claims about live "
            "sensors, traffic, maps, or navigation. Return a JSON object with a "
            "'notes_by_token' object containing exactly one plain-text note for every "
            "input token.\n"
            f"Candidate facts: {json.dumps(facts_by_token, sort_keys=True)}"
        )
        response = self._generate(
            prompt,
            max_output_tokens=MAX_RECOMMENDATION_OUTPUT_TOKENS,
            json_response=True,
        )
        notes_by_token = self._validated_recommendation_notes(
            response,
            set(facts_by_token),
        )
        if notes_by_token is None:
            return fallback_reasons
        return [
            f"{fallback} {notes_by_token[token]}"
            for fallback, token in zip(fallback_reasons, facts_by_token, strict=True)
        ]

    def _generate(
        self,
        prompt: str,
        *,
        max_output_tokens: int,
        json_response: bool,
    ) -> str | None:
        configuration = self._configuration_provider()
        if configuration.api_key is None:
            return None

        api_key = configuration.api_key.get_secret_value()
        if not api_key.strip() or not configuration.model.strip():
            return None

        try:
            from google.genai import types
            from google.genai.errors import APIError
            import httpx

            with self._client_factory(api_key) as client:
                response = client.models.generate_content(
                    model=configuration.model,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        temperature=0.2,
                        max_output_tokens=max_output_tokens,
                        response_mime_type=(
                            "application/json" if json_response else "text/plain"
                        ),
                    ),
                )
        except ImportError as exc:
            logger.warning(
                "Gemini SDK is unavailable (%s); using deterministic explanations.",
                type(exc).__name__,
            )
            return None
        except (APIError, httpx.HTTPError, TimeoutError) as exc:
            logger.warning(
                "Gemini request failed (%s); using deterministic explanations.",
                type(exc).__name__,
            )
            return None
        except Exception as exc:
            logger.warning(
                "Gemini request failed unexpectedly (%s); using deterministic explanations.",
                type(exc).__name__,
            )
            return None

        text = getattr(response, "text", None)
        if (
            not isinstance(text, str)
            or not text.strip()
            or len(text) > MAX_RESPONSE_LENGTH
            or api_key.casefold() in text.casefold()
        ):
            return None
        return text.strip()

    @staticmethod
    def _validated_note(response: str | None) -> str | None:
        if response is None:
            return None
        note = response.strip()
        lowered = note.casefold()
        if (
            not note
            or len(note) > MAX_NOTE_LENGTH
            or any(character.isdigit() for character in note)
            or any(term in lowered for term in SENSITIVE_TERMS)
            or note.startswith(("{", "["))
        ):
            return None
        return note

    @classmethod
    def _validated_recommendation_notes(
        cls,
        response: str | None,
        expected_tokens: set[str],
    ) -> dict[str, str] | None:
        if response is None:
            return None
        try:
            payload = json.loads(response)
        except json.JSONDecodeError:
            return None
        if not isinstance(payload, dict):
            return None
        notes = payload.get("notes_by_token")
        if not isinstance(notes, dict) or set(notes) != expected_tokens:
            return None
        validated_notes: dict[str, str] = {}
        for token, note in notes.items():
            if not isinstance(note, str):
                return None
            validated_note = cls._validated_note(note)
            if validated_note is None:
                return None
            validated_notes[token] = validated_note
        return validated_notes


gemini_explanation_service = GeminiExplanationService()
