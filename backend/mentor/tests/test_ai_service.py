import json
import os
from unittest.mock import MagicMock, patch
import requests
from django.test import SimpleTestCase

from mentor.services.ai_service import (
    AIAuthenticationError,
    AIConfigurationError,
    AIProviderUnavailableError,
    AIRateLimitError,
    AITimeoutError,
    InvalidAIResponseError,
    call_llm,
)
from mentor.services.analysis_service import analyze_submission
from mentor.services.practice_service import generate_practice_questions


class AIServiceTests(SimpleTestCase):
    def test_missing_api_key_raises_configuration_error(self):
        with patch.dict(os.environ, {'AI_PROVIDER': 'groq', 'AI_API_KEY': ''}, clear=False):
            with self.assertRaises(AIConfigurationError):
                call_llm([{'role': 'user', 'content': 'hello'}])

    def test_unsupported_provider_raises_configuration_error(self):
        with patch.dict(os.environ, {'AI_PROVIDER': 'unknown_llm', 'AI_API_KEY': 'test-key'}, clear=False):
            with self.assertRaises(AIConfigurationError):
                call_llm([{'role': 'user', 'content': 'hello'}])

    @patch('mentor.services.ai_service.requests.post')
    def test_timeout_raises_ai_timeout_error(self, mock_post):
        mock_post.side_effect = requests.Timeout('timed out')
        with patch.dict(os.environ, {'AI_PROVIDER': 'groq', 'AI_API_KEY': 'test-key'}, clear=False):
            with self.assertRaises(AITimeoutError):
                call_llm([{'role': 'user', 'content': 'hello'}])

    @patch('mentor.services.ai_service.requests.post')
    def test_network_error_raises_provider_unavailable(self, mock_post):
        mock_post.side_effect = requests.ConnectionError('dns failure')
        with patch.dict(os.environ, {'AI_PROVIDER': 'groq', 'AI_API_KEY': 'test-key'}, clear=False):
            with self.assertRaises(AIProviderUnavailableError):
                call_llm([{'role': 'user', 'content': 'hello'}])

    @patch('mentor.services.ai_service.requests.post')
    def test_http_error_statuses_map_to_specific_exceptions(self, mock_post):
        cases = [
            (401, AIAuthenticationError),
            (403, AIAuthenticationError),
            (429, AIRateLimitError),
            (500, AIProviderUnavailableError),
            (503, AIProviderUnavailableError),
            (400, InvalidAIResponseError),
        ]
        with patch.dict(os.environ, {'AI_PROVIDER': 'groq', 'AI_API_KEY': 'test-key'}, clear=False):
            for status_code, expected_exc in cases:
                resp = MagicMock()
                resp.status_code = status_code
                mock_post.return_value = resp
                with self.assertRaises(expected_exc):
                    call_llm([{'role': 'user', 'content': 'hello'}])

    @patch('mentor.services.ai_service.requests.post')
    def test_analyze_submission_and_practice_with_mocked_provider(self, mock_post):
        analysis_json = json.dumps({
            'title': 'Division by zero in Python',
            'language': 'python',
            'difficulty': 'beginner',
            'analysis': {
                'status': 'error_detected',
                'program_summary': 'Divides 10 by 0.',
                'concept': 'ZeroDivisionError',
                'explanation': 'Dividing any number by zero is undefined in Python.',
                'errors': [{
                    'line': 1,
                    'type': 'runtime_error',
                    'problem': 'Division by zero.',
                    'cause': 'The denominator is 0.',
                }],
                'hints': ['Check the value of the divisor before dividing.'],
                'corrected_code': 'print(10 / 2)',
                'example_code': '',
                'predicted_output': None,
                'debugging_steps': ['Verify the denominator is not 0.'],
                'missing_information': [],
                'clarification_questions': [],
                'key_takeaway': 'Always guard against zero denominators.',
            },
        })

        resp = MagicMock()
        resp.status_code = 200
        resp.json.return_value = {'choices': [{'message': {'content': analysis_json}}]}
        mock_post.return_value = resp

        with patch.dict(os.environ, {'AI_PROVIDER': 'groq', 'AI_API_KEY': 'test-key'}, clear=False):
            result = analyze_submission({'language': 'python', 'code_snippet': 'print(10 / 0)'})
            self.assertEqual(result['difficulty'], 'beginner')
            self.assertEqual(result['analysis']['status'], 'error_detected')

            practice_json = json.dumps({
                'questions': [
                    {
                        'difficulty': 'beginner',
                        'question': 'Write a safe division check for a / b.',
                        'hint': 'Use an if statement to check b == 0.',
                        'sample_answer': 'if b != 0:\n    print(a / b)',
                    },
                    {
                        'difficulty': 'beginner',
                        'question': 'Calculate average of a list only when non-empty.',
                        'hint': 'Check len(items) > 0 first.',
                        'sample_answer': 'avg = sum(items) / len(items) if items else 0',
                    },
                    {
                        'difficulty': 'beginner',
                        'question': 'Prompt a user for a divisor until it is non-zero.',
                        'hint': 'Use a while loop checking divisor == 0.',
                        'sample_answer': 'while d == 0:\n    d = int(input())',
                    },
                ]
            })
            resp.json.return_value = {'choices': [{'message': {'content': practice_json}}]}
            questions = generate_practice_questions('python', 'beginner', 'ZeroDivisionError')
            self.assertEqual(len(questions), 3)
