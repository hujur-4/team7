"""DRF serializers for CodeMentor sessions and practice questions."""

from rest_framework import serializers

from mentor.models import DebugSession, PracticeQuestion, VALID_DIFFICULTIES
from mentor.services.prompts import INPUT_LIMITS, VALID_LANGUAGES_WITH_AUTO
from mentor.validators import validate_submission_input

SUBMISSION_ALLOWED_FIELDS = {'language', 'code_snippet', 'error_message', 'question'}
UPDATE_ALLOWED_FIELDS = {'helpful', 'difficulty'}


class SubmissionSerializer(serializers.Serializer):
    """Validates student analysis submissions across all 7 input combinations."""

    language = serializers.ChoiceField(
        choices=[(lang, lang) for lang in VALID_LANGUAGES_WITH_AUTO],
        default='auto',
        required=False,
    )
    code_snippet = serializers.CharField(
        required=False,
        allow_null=True,
        allow_blank=True,
        trim_whitespace=False,
        max_length=INPUT_LIMITS['code_snippet'],
    )
    error_message = serializers.CharField(
        required=False,
        allow_null=True,
        allow_blank=True,
        trim_whitespace=False,
        max_length=INPUT_LIMITS['error_message'],
    )
    question = serializers.CharField(
        required=False,
        allow_null=True,
        allow_blank=True,
        trim_whitespace=False,
        max_length=INPUT_LIMITS['question'],
    )

    def validate(self, attrs):
        raw = self.initial_data
        if not isinstance(raw, dict):
            raise serializers.ValidationError('Request body must be a JSON object.')

        unknown = sorted(set(raw.keys()) - SUBMISSION_ALLOWED_FIELDS)
        if unknown:
            raise serializers.ValidationError(
                f"Unexpected field(s): {', '.join(unknown)}."
            )

        for field in ('code_snippet', 'error_message', 'question'):
            if field in raw and raw[field] is not None and not isinstance(raw[field], str):
                raise serializers.ValidationError({field: f'{field} must be a string or null.'})

        if 'language' in raw and not isinstance(raw['language'], str):
            raise serializers.ValidationError({'language': 'language must be a string.'})

        candidate = {
            'language': attrs.get('language', 'auto'),
            'code_snippet': attrs.get('code_snippet'),
            'error_message': attrs.get('error_message'),
            'question': attrs.get('question'),
        }
        try:
            return validate_submission_input(candidate)
        except ValueError as exc:
            raise serializers.ValidationError(str(exc)) from exc


class PracticeQuestionSerializer(serializers.ModelSerializer):
    """Serializes a generated practice question."""

    session_id = serializers.IntegerField(read_only=True)

    class Meta:
        model = PracticeQuestion
        fields = [
            'id',
            'session_id',
            'difficulty',
            'question',
            'hint',
            'sample_answer',
            'created_at',
        ]
        read_only_fields = fields


class SessionListSerializer(serializers.ModelSerializer):
    """Lightweight session representation for sidebar history."""

    class Meta:
        model = DebugSession
        fields = [
            'id',
            'title',
            'language',
            'difficulty',
            'helpful',
            'created_at',
        ]
        read_only_fields = fields


class SessionDetailSerializer(serializers.ModelSerializer):
    """Full session representation including nested practice questions."""

    practice_questions = PracticeQuestionSerializer(many=True, read_only=True)

    class Meta:
        model = DebugSession
        fields = [
            'id',
            'title',
            'language',
            'difficulty',
            'code_snippet',
            'error_message',
            'question',
            'analysis',
            'helpful',
            'created_at',
            'practice_questions',
        ]
        read_only_fields = fields


class SessionUpdateSerializer(serializers.ModelSerializer):
    """Validates PATCH updates restricted strictly to helpful and difficulty."""

    helpful = serializers.BooleanField(required=False, allow_null=True)
    difficulty = serializers.ChoiceField(
        choices=[(d, d) for d in VALID_DIFFICULTIES],
        required=False,
    )

    class Meta:
        model = DebugSession
        fields = ['helpful', 'difficulty']

    def validate(self, attrs):
        raw = self.initial_data
        if not isinstance(raw, dict):
            raise serializers.ValidationError('Request body must be a JSON object.')

        unknown = sorted(set(raw.keys()) - UPDATE_ALLOWED_FIELDS)
        if unknown:
            raise serializers.ValidationError(
                f"Cannot modify protected or unknown field(s): {', '.join(unknown)}."
            )

        if not any(field in raw for field in UPDATE_ALLOWED_FIELDS):
            raise serializers.ValidationError(
                'Provide at least one updatable field: helpful or difficulty.'
            )

        if 'helpful' in raw and raw['helpful'] is not None and not isinstance(raw['helpful'], bool):
            raise serializers.ValidationError({'helpful': 'helpful must be true, false, or null.'})

        return attrs
