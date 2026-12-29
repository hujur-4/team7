"""Submission analysis orchestration service."""

from mentor.services.ai_service import call_llm
from mentor.services.prompts import build_analysis_messages
from mentor.validators import (
    validate_analysis_response,
    validate_submission_input,
    verify_error_lines,
)


def analyze_submission(data: dict) -> dict:
    """Validate submission, build dynamic prompt, call LLM, and validate JSON output."""
    validated_input = validate_submission_input(data)
    messages = build_analysis_messages(validated_input)
    raw_response = call_llm(messages)
    validated_result = validate_analysis_response(raw_response)
    return verify_error_lines(validated_result, validated_input.get('code_snippet'))
