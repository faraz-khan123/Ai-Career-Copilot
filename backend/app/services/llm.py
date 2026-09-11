"""
Thin wrapper around the Gemini chat model so the rest of the app never talks
to langchain_google_genai directly. Centralizing this means we can swap models,
add retries, or switch providers in one place later.
"""
import json
import re
from google.api_core.exceptions import ResourceExhausted, Unauthenticated, PermissionDenied
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.messages import SystemMessage, HumanMessage

from app.core.config import settings


class LLMNotConfigured(Exception):
    """Raised when GEMINI_API_KEY is missing so callers can return a clean 400, not a 500."""
    pass


class LLMRateLimited(Exception):
    """
    Raised when Gemini's API quota is exhausted (very common on the free tier —
    only 20 requests/day per model). Callers should return a clean 429, not a 500.
    """
    pass


class LLMAuthError(Exception):
    """
    Raised when Gemini rejects the API key itself (invalid, revoked, or the key
    format Google's own service doesn't currently accept — as of mid-2026 some
    newly-issued "AQ."-prefixed keys are rejected with ACCESS_TOKEN_TYPE_UNSUPPORTED,
    a known issue on Google's side, not something fixable in this codebase).
    Callers should return a clean 401, not a 500.
    """
    pass


def get_llm(temperature: float | None = None) -> ChatGoogleGenerativeAI:
    if not settings.GEMINI_API_KEY:
        raise LLMNotConfigured(
            "GEMINI_API_KEY is not set. Add it to backend/.env — see the README for how to get one."
        )
    kwargs = {
        "model": "gemini-3.6-flash",
        "google_api_key": settings.GEMINI_API_KEY,
    }
    # Gemini 3.x models are tuned for their default temperature (1.0) — Google's own
    # docs warn that lowering it can cause reasoning loops or degraded output, so we
    # only override it if a caller explicitly asks us to.
    if temperature is not None:
        kwargs["temperature"] = temperature
    return ChatGoogleGenerativeAI(**kwargs)


def ask_json(system_prompt: str, user_prompt: str, temperature: float | None = None) -> dict:
    """
    Sends a system+user prompt to Gemini and parses the reply as JSON.
    The system prompt should always instruct the model to return ONLY JSON.
    Raises ValueError with the raw text if parsing fails, so callers can log/debug it.
    """
    llm = get_llm(temperature=temperature)
    messages = [SystemMessage(content=system_prompt), HumanMessage(content=user_prompt)]
    try:
        response = llm.invoke(messages)
    except ResourceExhausted as e:
        raise LLMRateLimited(
            "You've hit Gemini's free-tier daily limit (20 requests/day per model). "
            "Wait a bit and try again, or use a different Google account's API key. "
            "See https://ai.google.dev/gemini-api/docs/rate-limits for details."
        ) from e
    except (Unauthenticated, PermissionDenied) as e:
        raise LLMAuthError(
            "Gemini rejected this API key (invalid credentials). If your key starts with "
            "'AQ.' instead of 'AIzaSy...', this is a known issue on Google's side affecting "
            "newly-issued keys — try generating a key from an existing (not brand-new) Google "
            "Cloud project, or use a different Google account's key. Otherwise, double-check "
            "you copied the full key correctly into backend/.env."
        ) from e
    raw = response.content.strip()
    return _parse_json_loose(raw)


def _parse_json_loose(raw: str) -> dict:
    """Models sometimes wrap JSON in ```json fences or add stray text — strip that defensively."""
    fenced = re.search(r"```(?:json)?\s*(\{.*?\}|\[.*?\])\s*```", raw, re.DOTALL)
    candidate = fenced.group(1) if fenced else raw

    if not candidate.strip().startswith(("{", "[")):
        first = min(
            (i for i in [candidate.find("{"), candidate.find("[")] if i != -1),
            default=-1,
        )
        if first != -1:
            candidate = candidate[first:]

    try:
        return json.loads(candidate)
    except json.JSONDecodeError as e:
        raise ValueError(f"Model did not return valid JSON. Raw response:\n{raw}") from e
