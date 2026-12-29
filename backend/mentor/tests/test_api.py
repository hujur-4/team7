import copy
import json
from unittest.mock import MagicMock, patch
import requests
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from mentor.models import DebugSession, PracticeQuestion


def _mock_analysis_json(
    title='IndexError when reading a list',
    language='python',
    difficulty='beginner',
    status_val='error_detected',
    predicted_output=None,
):
    errors = (
        [
            {
                'line': 2,
                'type': 'runtime_error',
                'problem': 'Index 3 does not exist.',
                'cause': 'List positions start at 0, so the last valid index is 2.',
            }
        ]
        if status_val == 'error_detected'
        else []
    )
    return json.dumps({
        'title': title,
        'language': language,
        'difficulty': difficulty,
        'analysis': {
            'status': status_val,
            'program_summary': 'Reads an element from a list.',
            'concept': 'Zero-based indexing',
            'explanation': 'Lists in Python start at index 0.',
            'errors': errors,
            'hints': ['Count positions starting from 0.'] if status_val == 'error_detected' else [],
            'corrected_code': 'nums = [1, 2, 3]\nprint(nums[2])' if status_val == 'error_detected' else '',
            'example_code': '',
            'predicted_output': predicted_output,
            'debugging_steps': ['Check len(nums).'] if status_val == 'error_detected' else [],
            'missing_information': [],
            'clarification_questions': ['What did you expect?'] if status_val == 'needs_context' else [],
            'key_takeaway': 'Valid list indices run from 0 to len(list) - 1.',
        },
    })


def _mock_practice_json(difficulty='beginner'):
    return json.dumps({
        'questions': [
            {
                'difficulty': difficulty,
                'question': 'Access the first element of [10, 20, 30].',
                'hint': 'Index 0 is the first position.',
                'sample_answer': 'print(nums[0])',
            },
            {
                'difficulty': difficulty,
                'question': 'Access the last element of a 4-item list.',
                'hint': 'Last index is length minus 1.',
                'sample_answer': 'print(nums[3])',
            },
            {
                'difficulty': difficulty,
                'question': 'Safely print the middle element of a list.',
                'hint': 'Use len(nums) // 2.',
                'sample_answer': 'print(nums[len(nums) // 2])',
            },
        ]
    })


class CodeMentorAPITests(APITestCase):
    def _ok_ai_response(self, content):
        resp = MagicMock()
        resp.status_code = 200
        resp.json.return_value = {'choices': [{'message': {'content': content}}]}
        return resp

    @patch('mentor.services.ai_service.requests.post')
    def test_create_session_all_seven_combinations(self, mock_post):
        mock_post.return_value = self._ok_ai_response(_mock_analysis_json())
        combos = [
            {'language': 'python', 'code_snippet': 'nums = [1, 2, 3]\nprint(nums[3])'},
            {'language': 'python', 'error_message': 'IndexError: list index out of range'},
            {'language': 'python', 'question': 'How does list indexing work?'},
            {
                'language': 'python',
                'code_snippet': 'nums = [1, 2, 3]\nprint(nums[3])',
                'error_message': 'IndexError: list index out of range',
            },
            {
                'language': 'python',
                'code_snippet': 'a = 10\nb = 20\nprint(a - b)',
                'question': 'Why do I get -10 instead of 30?',
            },
            {
                'language': 'python',
                'error_message': 'IndexError: list index out of range',
                'question': 'Why is index 3 invalid?',
            },
            {
                'language': 'python',
                'code_snippet': 'nums = [1, 2, 3]\nprint(nums[3])',
                'error_message': 'IndexError: list index out of range',
                'question': 'Why does this fail?',
            },
        ]
        with patch.dict('os.environ', {'AI_PROVIDER': 'groq', 'AI_API_KEY': 'test-key'}):
            for payload in combos:
                res = self.client.post(reverse('session-list-create'), payload, format='json')
                self.assertEqual(res.status_code, status.HTTP_201_CREATED)
                self.assertIn('id', res.data)

        self.assertEqual(DebugSession.objects.count(), 7)

    def test_create_session_invalid_inputs_return_400_without_calling_ai(self):
        invalid_payloads = [
            {},
            {'language': 'python', 'code_snippet': '   \n\t '},
            {'language': 'ruby', 'code_snippet': 'puts 1'},
            {'language': 'python', 'code_snippet': 'x' * 5001},
            {'language': 'python', 'error_message': 'e' * 2001},
            {'language': 'python', 'question': 'q' * 501},
        ]
        for payload in invalid_payloads:
            res = self.client.post(reverse('session-list-create'), payload, format='json')
            self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
            self.assertEqual(res.data['code'], 'INVALID_INPUT')
        self.assertEqual(DebugSession.objects.count(), 0)

    @patch('mentor.services.ai_service.requests.post')
    def test_preserves_indentation_and_null_optional_fields(self, mock_post):
        mock_post.return_value = self._ok_ai_response(_mock_analysis_json(status_val='no_error_found'))
        code = 'def f():\n    return 42\n'
        with patch.dict('os.environ', {'AI_PROVIDER': 'groq', 'AI_API_KEY': 'test-key'}):
            res = self.client.post(
                reverse('session-list-create'),
                {'language': 'python', 'code_snippet': code, 'error_message': None, 'question': None},
                format='json',
            )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data['code_snippet'], code)

    @patch('mentor.services.ai_service.requests.post')
    def test_ai_failures_return_502_and_do_not_save_session(self, mock_post):
        with patch.dict('os.environ', {'AI_PROVIDER': 'groq', 'AI_API_KEY': 'test-key'}):
            # 1. Timeout
            mock_post.side_effect = requests.Timeout('timeout')
            res = self.client.post(reverse('session-list-create'), {'code_snippet': 'print(1)'}, format='json')
            self.assertEqual(res.status_code, status.HTTP_502_BAD_GATEWAY)
            self.assertEqual(res.data['code'], 'AI_TIMEOUT')

            # 2. Rate limit with Retry-After
            mock_post.side_effect = None
            rate_resp = MagicMock(status_code=429, headers={'Retry-After': '12'})
            mock_post.return_value = rate_resp
            res = self.client.post(reverse('session-list-create'), {'code_snippet': 'print(1)'}, format='json')
            self.assertEqual(res.status_code, status.HTTP_502_BAD_GATEWAY)
            self.assertEqual(res.data['code'], 'AI_RATE_LIMIT')
            self.assertEqual(res.data['retry_after'], 12)

            # 3. Auth failure
            mock_post.return_value = MagicMock(status_code=401, headers={})
            res = self.client.post(reverse('session-list-create'), {'code_snippet': 'print(1)'}, format='json')
            self.assertEqual(res.status_code, status.HTTP_502_BAD_GATEWAY)
            self.assertEqual(res.data['code'], 'AI_AUTHENTICATION_ERROR')

            # 4. Provider unavailable
            mock_post.return_value = MagicMock(status_code=503, headers={})
            res = self.client.post(reverse('session-list-create'), {'code_snippet': 'print(1)'}, format='json')
            self.assertEqual(res.status_code, status.HTTP_502_BAD_GATEWAY)
            self.assertEqual(res.data['code'], 'AI_UNAVAILABLE')

            # 5. Invalid JSON
            mock_post.return_value = self._ok_ai_response('{bad json')
            res = self.client.post(reverse('session-list-create'), {'code_snippet': 'print(1)'}, format='json')
            self.assertEqual(res.status_code, status.HTTP_502_BAD_GATEWAY)
            self.assertEqual(res.data['code'], 'INVALID_AI_RESPONSE')

            # 6. Missing required fields
            incomplete = json.loads(_mock_analysis_json())
            del incomplete['analysis']['key_takeaway']
            mock_post.return_value = self._ok_ai_response(json.dumps(incomplete))
            res = self.client.post(reverse('session-list-create'), {'code_snippet': 'print(1)'}, format='json')
            self.assertEqual(res.status_code, status.HTTP_502_BAD_GATEWAY)
            self.assertEqual(res.data['code'], 'INVALID_AI_RESPONSE')

        self.assertEqual(DebugSession.objects.count(), 0)

    def test_history_list_filters_detail_patch_and_delete(self):
        # Empty history
        res_empty = self.client.get(reverse('session-list-create'))
        self.assertEqual(res_empty.status_code, status.HTTP_200_OK)
        self.assertEqual(res_empty.data, [])

        s1 = DebugSession.objects.create(
            title='Py Beginner',
            language='python',
            difficulty='beginner',
            code_snippet='print(1)',
            analysis=json.loads(_mock_analysis_json(status_val='no_error_found'))['analysis'],
        )
        s2 = DebugSession.objects.create(
            title='Java Intermediate',
            language='java',
            difficulty='intermediate',
            code_snippet='class A {}',
            analysis=json.loads(_mock_analysis_json(language='java', difficulty='intermediate', status_val='no_error_found'))['analysis'],
        )

        # Newest first + lightweight fields
        res_all = self.client.get(reverse('session-list-create'))
        self.assertEqual([item['id'] for item in res_all.data], [s2.id, s1.id])
        self.assertNotIn('code_snippet', res_all.data[0])
        self.assertNotIn('analysis', res_all.data[0])

        # Filters
        res_py = self.client.get(reverse('session-list-create'), {'language': 'python'})
        self.assertEqual([item['id'] for item in res_py.data], [s1.id])

        res_int = self.client.get(reverse('session-list-create'), {'difficulty': 'intermediate'})
        self.assertEqual([item['id'] for item in res_int.data], [s2.id])

        res_combo = self.client.get(reverse('session-list-create'), {'language': 'python', 'difficulty': 'intermediate'})
        self.assertEqual(res_combo.data, [])

        # Detail without AI call
        with patch('mentor.services.ai_service.requests.post') as mock_post:
            res_detail = self.client.get(reverse('session-detail', args=[s1.id]))
            self.assertEqual(res_detail.status_code, status.HTTP_200_OK)
            self.assertEqual(res_detail.data['id'], s1.id)
            mock_post.assert_not_called()

        # 404
        self.assertEqual(self.client.get(reverse('session-detail', args=[99999])).status_code, status.HTTP_404_NOT_FOUND)

        # PATCH helpful & difficulty
        res_patch = self.client.patch(
            reverse('session-detail', args=[s1.id]),
            {'helpful': True, 'difficulty': 'intermediate'},
            format='json',
        )
        self.assertEqual(res_patch.status_code, status.HTTP_200_OK)
        self.assertTrue(res_patch.data['helpful'])
        self.assertEqual(res_patch.data['difficulty'], 'intermediate')

        # Reject protected fields
        res_bad_patch = self.client.patch(
            reverse('session-detail', args=[s1.id]),
            {'title': 'Tampered', 'helpful': False},
            format='json',
        )
        self.assertEqual(res_bad_patch.status_code, status.HTTP_400_BAD_REQUEST)

        # Cascade delete
        PracticeQuestion.objects.create(
            session=s1,
            difficulty='beginner',
            question='Q1',
            hint='H1',
            sample_answer='A1',
        )
        res_del = self.client.delete(reverse('session-detail', args=[s1.id]))
        self.assertEqual(res_del.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(DebugSession.objects.filter(pk=s1.id).exists())
        self.assertEqual(PracticeQuestion.objects.filter(session_id=s1.id).count(), 0)
        self.assertTrue(DebugSession.objects.filter(pk=s2.id).exists())

    @patch('mentor.services.ai_service.requests.post')
    def test_practice_generation_reuse_and_validation(self, mock_post):
        session = DebugSession.objects.create(
            title='IndexError',
            language='python',
            difficulty='beginner',
            code_snippet='nums = [1]\nprint(nums[1])',
            analysis=json.loads(_mock_analysis_json())['analysis'],
        )
        url = reverse('session-practice', args=[session.id])

        with patch.dict('os.environ', {'AI_PROVIDER': 'groq', 'AI_API_KEY': 'test-key'}):
            # Incomplete (only 2 questions) -> 502, no partial DB writes
            bad_2 = json.loads(_mock_practice_json())
            bad_2['questions'] = bad_2['questions'][:2]
            mock_post.return_value = self._ok_ai_response(json.dumps(bad_2))
            res_bad = self.client.post(url)
            self.assertEqual(res_bad.status_code, status.HTTP_502_BAD_GATEWAY)
            self.assertEqual(PracticeQuestion.objects.count(), 0)

            # Duplicate questions -> 502, no partial DB writes
            dup = json.loads(_mock_practice_json())
            dup['questions'][1]['question'] = dup['questions'][0]['question']
            mock_post.return_value = self._ok_ai_response(json.dumps(dup))
            res_dup = self.client.post(url)
            self.assertEqual(res_dup.status_code, status.HTTP_502_BAD_GATEWAY)
            self.assertEqual(PracticeQuestion.objects.count(), 0)

            # Valid 3 questions -> 201
            mock_post.return_value = self._ok_ai_response(_mock_practice_json())
            res_ok = self.client.post(url)
            self.assertEqual(res_ok.status_code, status.HTTP_201_CREATED)
            self.assertEqual(len(res_ok.data), 3)
            self.assertEqual(PracticeQuestion.objects.count(), 3)

            # Reuse existing -> 200 without calling AI again
            mock_post.reset_mock()
            res_reuse = self.client.post(url)
            self.assertEqual(res_reuse.status_code, status.HTTP_200_OK)
            self.assertEqual(len(res_reuse.data), 3)
            mock_post.assert_not_called()

        # Missing session -> 404
        self.assertEqual(
            self.client.post(reverse('session-practice', args=[99999])).status_code,
            status.HTTP_404_NOT_FOUND,
        )
