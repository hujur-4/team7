"""Django REST Framework views for CodeMentor API endpoints."""

from django.db import DatabaseError, transaction
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from mentor.models import DebugSession, PracticeQuestion
from mentor.serializers import (
    PracticeQuestionSerializer,
    SessionDetailSerializer,
    SessionListSerializer,
    SessionUpdateSerializer,
    SubmissionSerializer,
)
from mentor.services.ai_service import (
    AIAuthenticationError,
    AIConfigurationError,
    AIProviderUnavailableError,
    AIRateLimitError,
    AIServiceError,
    AITimeoutError,
    InvalidAIResponseError,
)
from mentor.services.analysis_service import analyze_submission
from mentor.services.practice_service import generate_practice_questions
from mentor.services.prompts import SUPPORTED_LANGUAGES, VALID_DIFFICULTIES


def error_response(message: str, code: str, http_status: int, **extra) -> Response:
    """Build a consistent, safe JSON error response."""
    payload = {'error': message, 'code': code}
    payload.update(extra)
    return Response(payload, status=http_status)


def _format_validation_error(detail) -> str:
    if isinstance(detail, dict):
        parts = []
        for key, val in detail.items():
            msg = _format_validation_error(val)
            parts.append(msg if key == 'non_field_errors' else f'{key}: {msg}')
        return ' '.join(parts)
    if isinstance(detail, list):
        return ' '.join(_format_validation_error(item) for item in detail)
    return str(detail)


def _map_ai_error(exc: AIServiceError) -> Response:
    if isinstance(exc, AIRateLimitError):
        extra = {'retry_after': exc.retry_after} if exc.retry_after is not None else {}
        return error_response(
            'AI usage limit reached. Please try again later.',
            'AI_RATE_LIMIT',
            status.HTTP_502_BAD_GATEWAY,
            **extra,
        )
    if isinstance(exc, AITimeoutError):
        return error_response(
            'The AI mentor timed out. Please try again.',
            'AI_TIMEOUT',
            status.HTTP_502_BAD_GATEWAY,
        )
    if isinstance(exc, AIAuthenticationError):
        return error_response(
            'AI provider authentication failed. Please check server configuration.',
            'AI_AUTHENTICATION_ERROR',
            status.HTTP_502_BAD_GATEWAY,
        )
    if isinstance(exc, AIConfigurationError):
        return error_response(
            'AI provider is not properly configured on the server.',
            'AI_CONFIGURATION_ERROR',
            status.HTTP_502_BAD_GATEWAY,
        )
    if isinstance(exc, AIProviderUnavailableError):
        return error_response(
            'The AI provider is temporarily unavailable. Please try again shortly.',
            'AI_UNAVAILABLE',
            status.HTTP_502_BAD_GATEWAY,
        )
    if isinstance(exc, InvalidAIResponseError):
        return error_response(
            'The AI returned an unusable response. Please try again.',
            'INVALID_AI_RESPONSE',
            status.HTTP_502_BAD_GATEWAY,
        )
    return error_response(
        'An unexpected AI service error occurred.',
        'AI_SERVICE_ERROR',
        status.HTTP_502_BAD_GATEWAY,
    )


class SessionListCreateView(APIView):
    """GET /api/sessions/ and POST /api/sessions/."""

    def get(self, request):
        language = request.query_params.get('language')
        difficulty = request.query_params.get('difficulty')

        if language is not None and language != '' and language not in (*SUPPORTED_LANGUAGES, 'auto'):
            return error_response(
                'Invalid language filter. Choose python, java, javascript, or auto.',
                'INVALID_FILTER',
                status.HTTP_400_BAD_REQUEST,
            )

        if difficulty is not None and difficulty != '' and difficulty not in VALID_DIFFICULTIES:
            return error_response(
                'Invalid difficulty filter. Choose beginner, intermediate, or advanced.',
                'INVALID_FILTER',
                status.HTTP_400_BAD_REQUEST,
            )

        try:
            queryset = DebugSession.objects.all()
            if language:
                queryset = queryset.filter(language=language)
            if difficulty:
                queryset = queryset.filter(difficulty=difficulty)
            serializer = SessionListSerializer(queryset, many=True)
            return Response(serializer.data, status=status.HTTP_200_OK)
        except DatabaseError:
            return error_response(
                'Unable to load session history right now.',
                'DATABASE_ERROR',
                status.HTTP_503_SERVICE_UNAVAILABLE,
            )

    def post(self, request):
        serializer = SubmissionSerializer(data=request.data)
        if not serializer.is_valid():
            return error_response(
                _format_validation_error(serializer.errors),
                'INVALID_INPUT',
                status.HTTP_400_BAD_REQUEST,
                details=serializer.errors,
            )

        validated = serializer.validated_data

        try:
            ai_result = analyze_submission(validated)
        except ValueError as exc:
            return error_response(str(exc), 'INVALID_INPUT', status.HTTP_400_BAD_REQUEST)
        except AIServiceError as exc:
            return _map_ai_error(exc)

        try:
            session = DebugSession.objects.create(
                title=ai_result['title'],
                language=ai_result['language'],
                difficulty=ai_result['difficulty'],
                code_snippet=validated.get('code_snippet'),
                error_message=validated.get('error_message'),
                question=validated.get('question'),
                analysis=ai_result['analysis'],
            )
        except DatabaseError:
            return error_response(
                'Unable to save your learning session right now.',
                'DATABASE_ERROR',
                status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        out = SessionDetailSerializer(session)
        return Response(out.data, status=status.HTTP_201_CREATED)


class SessionDetailView(APIView):
    """GET, PATCH, DELETE /api/sessions/{id}/."""

    def _get_session(self, session_id: int):
        return DebugSession.objects.prefetch_related('practice_questions').get(pk=session_id)

    def get(self, request, session_id: int):
        try:
            session = self._get_session(session_id)
        except DebugSession.DoesNotExist:
            return error_response('Session not found.', 'NOT_FOUND', status.HTTP_404_NOT_FOUND)
        except DatabaseError:
            return error_response(
                'Unable to retrieve session right now.',
                'DATABASE_ERROR',
                status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return Response(SessionDetailSerializer(session).data, status=status.HTTP_200_OK)

    def patch(self, request, session_id: int):
        try:
            session = self._get_session(session_id)
        except DebugSession.DoesNotExist:
            return error_response('Session not found.', 'NOT_FOUND', status.HTTP_404_NOT_FOUND)
        except DatabaseError:
            return error_response(
                'Unable to retrieve session right now.',
                'DATABASE_ERROR',
                status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        serializer = SessionUpdateSerializer(session, data=request.data, partial=True)
        if not serializer.is_valid():
            return error_response(
                _format_validation_error(serializer.errors),
                'INVALID_UPDATE',
                status.HTTP_400_BAD_REQUEST,
                details=serializer.errors,
            )

        try:
            serializer.save()
        except DatabaseError:
            return error_response(
                'Unable to update session right now.',
                'DATABASE_ERROR',
                status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(SessionDetailSerializer(session).data, status=status.HTTP_200_OK)

    def delete(self, request, session_id: int):
        try:
            session = DebugSession.objects.get(pk=session_id)
            session.delete()
        except DebugSession.DoesNotExist:
            return error_response('Session not found.', 'NOT_FOUND', status.HTTP_404_NOT_FOUND)
        except DatabaseError:
            return error_response(
                'Unable to delete session right now.',
                'DATABASE_ERROR',
                status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)


class SessionPracticeView(APIView):
    """POST /api/sessions/{id}/practice/."""

    def post(self, request, session_id: int):
        try:
            session = DebugSession.objects.prefetch_related('practice_questions').get(pk=session_id)
        except DebugSession.DoesNotExist:
            return error_response('Session not found.', 'NOT_FOUND', status.HTTP_404_NOT_FOUND)
        except DatabaseError:
            return error_response(
                'Unable to load session right now.',
                'DATABASE_ERROR',
                status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        existing = list(session.practice_questions.all())
        if len(existing) >= 3:
            serializer = PracticeQuestionSerializer(existing[:3], many=True)
            return Response(serializer.data, status=status.HTTP_200_OK)

        concept = ''
        if isinstance(session.analysis, dict):
            concept = str(session.analysis.get('concept') or '').strip()

        if session.language not in SUPPORTED_LANGUAGES or not concept:
            return error_response(
                'Select a supported language (Python, Java, or JavaScript) and complete analysis before generating practice questions.',
                'INSUFFICIENT_SESSION_CONTEXT',
                status.HTTP_400_BAD_REQUEST,
            )

        # Call AI outside any database transaction.
        try:
            generated = generate_practice_questions(
                language=session.language,
                difficulty=session.difficulty,
                concept=concept,
            )
        except ValueError as exc:
            return error_response(str(exc), 'INVALID_INPUT', status.HTTP_400_BAD_REQUEST)
        except AIServiceError as exc:
            return _map_ai_error(exc)

        try:
            with transaction.atomic():
                locked_session = DebugSession.objects.select_for_update().get(pk=session.pk)
                concurrent_existing = list(locked_session.practice_questions.all())
                if len(concurrent_existing) >= 3:
                    serializer = PracticeQuestionSerializer(concurrent_existing[:3], many=True)
                    return Response(serializer.data, status=status.HTTP_200_OK)

                created = PracticeQuestion.objects.bulk_create([
                    PracticeQuestion(
                        session=locked_session,
                        difficulty=item['difficulty'],
                        question=item['question'],
                        hint=item['hint'],
                        sample_answer=item['sample_answer'],
                    )
                    for item in generated
                ])
        except DatabaseError:
            return error_response(
                'Unable to save practice questions right now.',
                'DATABASE_ERROR',
                status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        serializer = PracticeQuestionSerializer(created, many=True)
        return Response(serializer.data, status=status.HTTP_201_CREATED)
