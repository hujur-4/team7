from django.db import IntegrityError
from django.test import TestCase

from mentor.models import DebugSession, PracticeQuestion


class DebugSessionModelTests(TestCase):
    def test_create_session_and_newest_first_ordering(self):
        first = DebugSession.objects.create(
            title='First session',
            language='python',
            difficulty='beginner',
            code_snippet='print(1)',
            analysis={'status': 'no_error_found', 'concept': 'Output'},
        )
        second = DebugSession.objects.create(
            title='Second session',
            language='javascript',
            difficulty='intermediate',
            error_message='ReferenceError: x is not defined',
            analysis={'status': 'error_detected', 'concept': 'Variable scope'},
        )

        sessions = list(DebugSession.objects.all())
        self.assertEqual(sessions[0].id, second.id)
        self.assertEqual(sessions[1].id, first.id)
        self.assertIsNone(first.helpful)

    def test_invalid_difficulty_rejected_by_db_constraint(self):
        with self.assertRaises(IntegrityError):
            DebugSession.objects.create(
                title='Invalid difficulty',
                language='python',
                difficulty='expert',
                analysis={'status': 'no_error_found'},
            )


class PracticeQuestionModelTests(TestCase):
    def test_cascade_delete_removes_practice_questions(self):
        session = DebugSession.objects.create(
            title='IndexError when reading a list',
            language='python',
            difficulty='beginner',
            code_snippet='nums = [1, 2, 3]\nprint(nums[3])',
            analysis={'status': 'error_detected', 'concept': 'Zero-based indexing'},
        )
        PracticeQuestion.objects.create(
            session=session,
            difficulty='beginner',
            question='What is the index of the last item in a 4-element list?',
            hint='Count starting from 0.',
            sample_answer='3',
        )

        self.assertEqual(PracticeQuestion.objects.count(), 1)
        session.delete()
        self.assertEqual(PracticeQuestion.objects.count(), 0)
