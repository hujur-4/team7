"""Strict input and AI structured response validators for CodeMentor."""

import json

from mentor.services.ai_service import InvalidAIResponseError
from mentor.services.prompts import (
    INPUT_LIMITS,
    VALID_DIFFICULTIES,
    VALID_LANGUAGES_WITH_AUTO,
)

VALID_STATUSES = (
    'error_detected',
    'no_error_found',
    'needs_context',
    'concept_explanation',
)

VALID_ERROR_TYPES = (
    'syntax_error',
    'runtime_error',
    'logical_error',
    'other_error',
)

TOP_LEVEL_KEYS = {'title', 'language', 'difficulty', 'analysis'}
ANALYSIS_KEYS = {
    'status',
    'program_summary',
    'concept',
    'explanation',
    'errors',
    'hints',
    'corrected_code',
    'example_code',
    'predicted_output',
    'debugging_steps',
    'missing_information',
    'clarification_questions',
    'key_takeaway',
}
ERROR_ITEM_REQUIRED_KEYS = {'line', 'type', 'problem', 'cause'}
ERROR_ITEM_ALLOWED_KEYS = {'line', 'source_line', 'type', 'problem', 'cause'}
PRACTICE_ITEM_KEYS = {'difficulty', 'question', 'hint', 'sample_answer'}


def _parse_json_object(raw: str | dict) -> dict:
    if isinstance(raw, dict):
        return raw
    if not isinstance(raw, str):
        raise InvalidAIResponseError('AI response must be a JSON object.')
    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise InvalidAIResponseError('AI response was not valid JSON.') from exc
    if not isinstance(parsed, dict):
        raise InvalidAIResponseError('AI response root must be a JSON object.')
    return parsed


def _require_non_empty_str(value, field_name: str, max_len: int | None = None) -> str:
    if not isinstance(value, str) or not value.strip():
        raise InvalidAIResponseError(f'AI field "{field_name}" must be a non-empty string.')
    if max_len is not None and len(value.strip()) > max_len:
        raise InvalidAIResponseError(f'AI field "{field_name}" exceeds {max_len} characters.')
    return value


def _require_str(value, field_name: str) -> str:
    if not isinstance(value, str):
        raise InvalidAIResponseError(f'AI field "{field_name}" must be a string.')
    return value


def _require_str_list(value, field_name: str) -> list[str]:
    if not isinstance(value, list):
        raise InvalidAIResponseError(f'AI field "{field_name}" must be a list.')
    cleaned = []
    for item in value:
        if not isinstance(item, str) or not item.strip():
            raise InvalidAIResponseError(f'All entries in "{field_name}" must be non-empty strings.')
        cleaned.append(item)
    return cleaned


def validate_submission_input(data: dict) -> dict:
    """Validate student submission input and preserve original indentation/blank lines."""
    if not isinstance(data, dict):
        raise ValueError('Request body must be a JSON object.')

    language = data.get('language', 'auto')
    if language not in VALID_LANGUAGES_WITH_AUTO:
        raise ValueError('Choose Python, Java, JavaScript, or Auto-detect.')

    cleaned = {'language': language}
    has_meaningful_input = False

    for field, max_len in INPUT_LIMITS.items():
        value = data.get(field)
        if value is None:
            cleaned[field] = None
            continue
        if not isinstance(value, str):
            raise ValueError(f'{field} must be a string.')
        if len(value) > max_len:
            raise ValueError(f'{field} must be at most {max_len} characters.')
        if value.strip():
            cleaned[field] = value
            has_meaningful_input = True
        else:
            cleaned[field] = None

    if not has_meaningful_input:
        raise ValueError('Enter code, an error message, or a programming question.')

    return cleaned


def validate_analysis_response(raw: str | dict) -> dict:
    """Strictly validate the structured AI analysis JSON response."""
    payload = _parse_json_object(raw)

    if set(payload.keys()) != TOP_LEVEL_KEYS:
        raise InvalidAIResponseError('AI response top-level keys do not match required schema.')

    title = _require_non_empty_str(payload['title'], 'title', max_len=150).strip()
    language = payload['language']
    if language not in VALID_LANGUAGES_WITH_AUTO:
        raise InvalidAIResponseError('AI response contained an unsupported language.')

    difficulty = payload['difficulty']
    if difficulty not in VALID_DIFFICULTIES:
        raise InvalidAIResponseError('AI response contained an invalid difficulty.')

    analysis = payload['analysis']
    if not isinstance(analysis, dict) or set(analysis.keys()) != ANALYSIS_KEYS:
        raise InvalidAIResponseError('AI analysis object keys do not match required schema.')

    status = analysis['status']
    if status not in VALID_STATUSES:
        raise InvalidAIResponseError('AI analysis contained an invalid status.')

    program_summary = _require_str(analysis['program_summary'], 'program_summary')
    concept = _require_non_empty_str(analysis['concept'], 'concept')
    explanation = _require_non_empty_str(analysis['explanation'], 'explanation')

    raw_errors = analysis['errors']
    if not isinstance(raw_errors, list):
        raise InvalidAIResponseError('AI field "errors" must be a list.')

    validated_errors = []
    for err in raw_errors:
        if not isinstance(err, dict):
            raise InvalidAIResponseError('Each error item must be a JSON object.')
        err_keys = set(err.keys())
        if not ERROR_ITEM_REQUIRED_KEYS.issubset(err_keys) or not err_keys.issubset(ERROR_ITEM_ALLOWED_KEYS):
            raise InvalidAIResponseError('Each error item must match required schema.')
        line = err['line']
        if line is not None and (not isinstance(line, int) or isinstance(line, bool) or line < 1):
            raise InvalidAIResponseError('Error line number must be a positive integer or null.')
        source_line = err.get('source_line')
        if source_line is not None and not isinstance(source_line, str):
            raise InvalidAIResponseError('Error source_line must be a string or null.')
        err_type = err['type']
        if err_type not in VALID_ERROR_TYPES:
            raise InvalidAIResponseError('Error item contained an invalid error type.')
        problem = _require_non_empty_str(err['problem'], 'errors[].problem')
        cause = _require_non_empty_str(err['cause'], 'errors[].cause')
        validated_errors.append({
            'line': line,
            'source_line': source_line,
            'type': err_type,
            'problem': problem,
            'cause': cause,
        })

    hints = _require_str_list(analysis['hints'], 'hints')
    corrected_code = _require_str(analysis['corrected_code'], 'corrected_code')
    example_code = _require_str(analysis['example_code'], 'example_code')
    if status == 'error_detected':
        # Never expose a complete corrected example in example_code before Reveal Correction.
        example_code = ''

    predicted_output = analysis['predicted_output']
    if predicted_output is not None and not isinstance(predicted_output, str):
        raise InvalidAIResponseError('AI field "predicted_output" must be a string or null.')

    debugging_steps = _require_str_list(analysis['debugging_steps'], 'debugging_steps')
    missing_information = _require_str_list(analysis['missing_information'], 'missing_information')
    clarification_questions = _require_str_list(
        analysis['clarification_questions'], 'clarification_questions'
    )
    key_takeaway = _require_non_empty_str(analysis['key_takeaway'], 'key_takeaway')

    # Status-content consistency checks
    if status == 'error_detected' and len(validated_errors) == 0:
        raise InvalidAIResponseError('Status "error_detected" requires at least one error.')
    if status == 'no_error_found':
        if len(validated_errors) > 0 or corrected_code.strip() != '':
            raise InvalidAIResponseError(
                'Status "no_error_found" must have empty errors and empty corrected_code.'
            )
    if status == 'needs_context' and len(clarification_questions) == 0:
        raise InvalidAIResponseError(
            'Status "needs_context" requires at least one clarification question.'
        )
    if status == 'concept_explanation' and len(validated_errors) > 0:
        raise InvalidAIResponseError('Status "concept_explanation" must have empty errors.')

    return {
        'title': title,
        'language': language,
        'difficulty': difficulty,
        'analysis': {
            'status': status,
            'program_summary': program_summary,
            'concept': concept,
            'explanation': explanation,
            'errors': validated_errors,
            'hints': hints,
            'corrected_code': corrected_code,
            'example_code': example_code,
            'predicted_output': predicted_output,
            'debugging_steps': debugging_steps,
            'missing_information': missing_information,
            'clarification_questions': clarification_questions,
            'key_takeaway': key_takeaway,
        },
    }


def verify_error_lines(validated_result: dict, code_snippet: str | None) -> dict:
    """Deterministically verify error line numbers against the original submitted code."""
    analysis = validated_result.get('analysis')
    if not isinstance(analysis, dict):
        return validated_result

    errors = analysis.get('errors')
    if not isinstance(errors, list):
        return validated_result

    has_code = isinstance(code_snippet, str) and bool(code_snippet.strip())
    lines = code_snippet.splitlines() if has_code else []
    total_lines = len(lines)

    verified_errors = []
    for err in errors:
        ai_line = err.get('line')
        source_line = err.get('source_line')

        if not has_code:
            verified_line = None
        else:
            valid_ai_line = (
                ai_line
                if (
                    isinstance(ai_line, int)
                    and not isinstance(ai_line, bool)
                    and 1 <= ai_line <= total_lines
                    and lines[ai_line - 1].strip() != ''
                )
                else None
            )

            if isinstance(source_line, str) and source_line.strip():
                exact_matches = [
                    idx for idx, line_text in enumerate(lines, start=1)
                    if line_text == source_line
                ]
                matches = exact_matches or [
                    idx for idx, line_text in enumerate(lines, start=1)
                    if line_text.strip() == source_line.strip()
                ]
                if len(matches) == 1:
                    verified_line = matches[0]
                elif len(matches) > 1:
                    verified_line = valid_ai_line if valid_ai_line in matches else None
                else:
                    verified_line = None
            else:
                verified_line = valid_ai_line

        verified_errors.append({
            'line': verified_line,
            'type': err['type'],
            'problem': err['problem'],
            'cause': err['cause'],
        })

    analysis['errors'] = verified_errors
    return validated_result


def validate_practice_response(raw: str | dict, expected_difficulty: str) -> list[dict]:
    """Strictly validate that the AI returned exactly 3 distinct practice questions."""
    if expected_difficulty not in VALID_DIFFICULTIES:
        raise ValueError('Expected difficulty must be beginner, intermediate, or advanced.')

    payload = _parse_json_object(raw)
    if set(payload.keys()) != {'questions'}:
        raise InvalidAIResponseError('Practice response must contain only the "questions" key.')

    questions = payload['questions']
    if not isinstance(questions, list) or len(questions) != 3:
        raise InvalidAIResponseError('Practice response must contain exactly 3 questions.')

    validated = []
    seen_questions = set()
    for item in questions:
        if not isinstance(item, dict) or set(item.keys()) != PRACTICE_ITEM_KEYS:
            raise InvalidAIResponseError('Each practice question must match required schema.')
        diff = _require_non_empty_str(item['difficulty'], 'questions[].difficulty').strip()
        if diff != expected_difficulty:
            raise InvalidAIResponseError('Practice question difficulty must match session difficulty.')
        q_text = _require_non_empty_str(item['question'], 'questions[].question').strip()
        hint_text = _require_non_empty_str(item['hint'], 'questions[].hint').strip()
        answer_text = _require_non_empty_str(item['sample_answer'], 'questions[].sample_answer').strip()

        if hint_text == answer_text:
            raise InvalidAIResponseError('Practice question hint must not duplicate sample_answer.')

        normalized_q = q_text.lower()
        if normalized_q in seen_questions:
            raise InvalidAIResponseError('Practice questions must be distinct.')
        seen_questions.add(normalized_q)

        validated.append({
            'difficulty': diff,
            'question': q_text,
            'hint': hint_text,
            'sample_answer': answer_text,
        })

    return validated
