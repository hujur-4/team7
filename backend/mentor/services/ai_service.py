"""Configurable server-side AI provider client for CodeMentor."""

import os
import requests


DEFAULT_GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions'
DEFAULT_GROQ_MODEL = 'openai/gpt-oss-20b'
DEFAULT_TIMEOUT = 30.0
SUPPORTED_PROVIDERS = ('groq', 'openai', 'openai_compatible')


class AIServiceError(Exception):
    """Base exception for AI provider and response failures."""


class AIConfigurationError(AIServiceError):
    """Raised when AI provider configuration or API key is missing/invalid."""


class AIAuthenticationError(AIServiceError):
    """Raised when the AI provider rejects credentials (HTTP 401/403)."""


class AIRateLimitError(AIServiceError):
    """Raised when the AI provider rate-limits requests (HTTP 429)."""

    def __init__(self, message: str, retry_after: int | None = None):
        super().__init__(message)
        self.retry_after = retry_after


class AITimeoutError(AIServiceError):
    """Raised when the AI provider request times out."""


class AIProviderUnavailableError(AIServiceError):
    """Raised when the AI provider is unreachable or returns a 5xx/network error."""


class InvalidAIResponseError(AIServiceError):
    """Raised when the AI provider returns malformed JSON or invalid schema."""


def get_ai_config() -> dict:
    """Read AI provider configuration from environment variables."""
    provider = os.environ.get('AI_PROVIDER', 'groq').strip().lower()
    if not provider or provider not in SUPPORTED_PROVIDERS:
        raise AIConfigurationError('AI provider is missing or unsupported.')

    api_key = os.environ.get('AI_API_KEY', '').strip()
    if not api_key:
        raise AIConfigurationError('AI_API_KEY is not configured.')

    model = os.environ.get('AI_MODEL', DEFAULT_GROQ_MODEL).strip() or DEFAULT_GROQ_MODEL
    api_url = os.environ.get('AI_API_URL', DEFAULT_GROQ_URL).strip() or DEFAULT_GROQ_URL

    raw_timeout = os.environ.get('AI_TIMEOUT', str(DEFAULT_TIMEOUT)).strip()
    try:
        timeout = float(raw_timeout)
        if timeout <= 0:
            raise ValueError('Timeout must be positive.')
    except ValueError as exc:
        raise AIConfigurationError('AI_TIMEOUT must be a positive number.') from exc

    return {
        'provider': provider,
        'api_key': api_key,
        'model': model,
        'api_url': api_url,
        'timeout': timeout,
    }


def call_llm(messages: list[dict[str, str]], response_format: dict | None = None) -> str:
    """Send a chat completion request to the configured LLM provider and return raw content."""
    config = get_ai_config()

    headers = {
        'Authorization': f"Bearer {config['api_key']}",
        'Content-Type': 'application/json',
    }
    payload = {
        'model': config['model'],
        'messages': messages,
        'temperature': 0.2,
        'response_format': response_format or {'type': 'json_object'},
    }

    try:
        response = requests.post(
            config['api_url'],
            headers=headers,
            json=payload,
            timeout=config['timeout'],
        )
    except requests.Timeout as exc:
        raise AITimeoutError('The AI mentor timed out while analyzing your request.') from exc
    except requests.RequestException as exc:
        raise AIProviderUnavailableError('Unable to reach the AI provider.') from exc

    if response.status_code in (401, 403):
        raise AIAuthenticationError('AI provider authentication failed.')
    if response.status_code == 429:
        retry_after = None
        raw_retry = response.headers.get('Retry-After') if hasattr(response, 'headers') else None
        if raw_retry is not None:
            try:
                parsed = int(float(str(raw_retry).strip()))
                if parsed > 0:
                    retry_after = parsed
            except (ValueError, TypeError):
                retry_after = None
        raise AIRateLimitError(
            'AI usage limit reached. Please try again later.',
            retry_after=retry_after,
        )
    if response.status_code >= 500:
        raise AIProviderUnavailableError('The AI provider is temporarily unavailable.')
    if response.status_code >= 400:
        raise InvalidAIResponseError('AI provider rejected the request.')

    try:
        data = response.json()
        content = data['choices'][0]['message']['content']
    except (ValueError, KeyError, IndexError, TypeError) as exc:
        raise InvalidAIResponseError('AI provider returned an unexpected payload.') from exc

    if not isinstance(content, str) or not content.strip():
        raise InvalidAIResponseError('AI provider returned an empty response.')

    return content
