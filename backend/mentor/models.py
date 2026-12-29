from django.db import models
from django.db.models import Q


DIFFICULTY_BEGINNER = 'beginner'
DIFFICULTY_INTERMEDIATE = 'intermediate'
DIFFICULTY_ADVANCED = 'advanced'

DIFFICULTY_CHOICES = [
    (DIFFICULTY_BEGINNER, 'Beginner'),
    (DIFFICULTY_INTERMEDIATE, 'Intermediate'),
    (DIFFICULTY_ADVANCED, 'Advanced'),
]

VALID_DIFFICULTIES = [
    DIFFICULTY_BEGINNER,
    DIFFICULTY_INTERMEDIATE,
    DIFFICULTY_ADVANCED,
]


class DebugSession(models.Model):
    """Stores a student's coding/debugging/question session and AI analysis."""

    id = models.AutoField(primary_key=True)
    title = models.CharField(max_length=150)
    language = models.CharField(max_length=30)
    difficulty = models.CharField(max_length=20, choices=DIFFICULTY_CHOICES)
    code_snippet = models.TextField(null=True, blank=True)
    error_message = models.TextField(null=True, blank=True)
    question = models.CharField(max_length=500, null=True, blank=True)
    analysis = models.JSONField()
    helpful = models.BooleanField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'debug_sessions'
        ordering = ['-created_at', '-id']
        constraints = [
            models.CheckConstraint(
                check=Q(difficulty__in=VALID_DIFFICULTIES),
                name='debug_sessions_valid_difficulty',
            ),
        ]

    def __str__(self) -> str:
        return f'{self.id}: {self.title} ({self.language}, {self.difficulty})'


class PracticeQuestion(models.Model):
    """Stores a practice exercise generated for a specific DebugSession."""

    id = models.AutoField(primary_key=True)
    session = models.ForeignKey(
        DebugSession,
        on_delete=models.CASCADE,
        related_name='practice_questions',
        db_column='session_id',
    )
    difficulty = models.CharField(max_length=20, choices=DIFFICULTY_CHOICES)
    question = models.TextField()
    hint = models.TextField()
    sample_answer = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'practice_questions'
        ordering = ['id']
        constraints = [
            models.CheckConstraint(
                check=Q(difficulty__in=VALID_DIFFICULTIES),
                name='practice_questions_valid_difficulty',
            ),
        ]

    def __str__(self) -> str:
        return f'PracticeQuestion {self.id} (Session {self.session_id}, {self.difficulty})'
