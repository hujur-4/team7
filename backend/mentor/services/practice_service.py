"""Practice question generation orchestration service."""

from mentor.services.ai_service import call_llm
from mentor.services.prompts import build_practice_messages
from mentor.validators import validate_practice_response


def generate_practice_questions(language: str, difficulty: str, concept: str) -> list[dict]:
    """Build practice prompt, call LLM, and validate exactly 3 distinct exercises."""
    messages = build_practice_messages(language, difficulty, concept)
    raw_response = call_llm(messages)
    return validate_practice_response(raw_response, expected_difficulty=difficulty)
