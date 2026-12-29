import copy
import json
from django.test import SimpleTestCase

from mentor.services.ai_service import InvalidAIResponseError
from mentor.validators import (
    validate_analysis_response,
    validate_practice_response,
    validate_submission_input,
    verify_error_lines,
)


def _valid_error_payload():
    return {
        'title': 'IndexError when reading a list',
        'language': 'python',
        'difficulty': 'beginner',
        'analysis': {
            'status': 'error_detected',
            'program_summary': 'Reads index 3 of a 3-element list.',
            'concept': 'Zero-based indexing',
            'explanation': 'Lists start at index 0, so valid indices are 0, 1, and 2.',
            'errors': [
                {
                    'line': 2,
                    'type': 'runtime_error',
                    'problem': 'Index 3 is out of range.',
                    'cause': 'The list only has 3 items (indices 0 to 2).',
                }
            ],
            'hints': ['Count list positions starting from 0.'],
            'corrected_code': 'nums = [1, 2, 3]\nprint(nums[2])',
            'example_code': '',
            'predicted_output': None,
            'debugging_steps': ['Print len(nums) before indexing.'],
            'missing_information': [],
            'clarification_questions': [],
            'key_takeaway': 'A list of length N has valid indices 0 through N - 1.',
        },
    }


class AIValidationTests(SimpleTestCase):
    def test_valid_analysis_statuses_pass(self):
        # 1. error_detected
        res = validate_analysis_response(json.dumps(_valid_error_payload()))
        self.assertEqual(res['analysis']['status'], 'error_detected')

        # 2. no_error_found
        ok_payload = copy.deepcopy(_valid_error_payload())
        ok_payload['analysis']['status'] = 'no_error_found'
        ok_payload['analysis']['errors'] = []
        ok_payload['analysis']['corrected_code'] = ''
        ok_payload['analysis']['predicted_output'] = '30'
        res_ok = validate_analysis_response(ok_payload)
        self.assertEqual(res_ok['analysis']['status'], 'no_error_found')

        # 3. needs_context
        ctx_payload = copy.deepcopy(_valid_error_payload())
        ctx_payload['analysis']['status'] = 'needs_context'
        ctx_payload['analysis']['errors'] = []
        ctx_payload['analysis']['corrected_code'] = ''
        ctx_payload['analysis']['missing_information'] = ['Expected output']
        ctx_payload['analysis']['clarification_questions'] = ['What result did you expect?']
        res_ctx = validate_analysis_response(ctx_payload)
        self.assertEqual(res_ctx['analysis']['status'], 'needs_context')

        # 4. concept_explanation
        con_payload = copy.deepcopy(_valid_error_payload())
        con_payload['analysis']['status'] = 'concept_explanation'
        con_payload['analysis']['errors'] = []
        con_payload['analysis']['corrected_code'] = ''
        con_payload['analysis']['example_code'] = 'def fact(n): return 1 if n <= 1 else n * fact(n - 1)'
        res_con = validate_analysis_response(con_payload)
        self.assertEqual(res_con['analysis']['status'], 'concept_explanation')

    def test_invalid_json_and_schema_violations_raise_error(self):
        with self.assertRaises(InvalidAIResponseError):
            validate_analysis_response('{not valid json')

        with self.assertRaises(InvalidAIResponseError):
            validate_analysis_response('[]')

        # Extra unknown top-level key
        extra_top = _valid_error_payload()
        extra_top['unexpected'] = True
        with self.assertRaises(InvalidAIResponseError):
            validate_analysis_response(extra_top)

        # Invalid difficulty
        bad_diff = _valid_error_payload()
        bad_diff['difficulty'] = 'expert'
        with self.assertRaises(InvalidAIResponseError):
            validate_analysis_response(bad_diff)

        # Invalid status
        bad_status = _valid_error_payload()
        bad_status['analysis']['status'] = 'something_else'
        with self.assertRaises(InvalidAIResponseError):
            validate_analysis_response(bad_status)

        # Invalid line numbers (0, negative, bool, string)
        for bad_line in (0, -1, True, '2'):
            bad_line_payload = _valid_error_payload()
            bad_line_payload['analysis']['errors'][0]['line'] = bad_line
            with self.assertRaises(InvalidAIResponseError):
                validate_analysis_response(bad_line_payload)

        # Status consistency violations
        bad_ok = _valid_error_payload()
        bad_ok['analysis']['status'] = 'no_error_found'
        with self.assertRaises(InvalidAIResponseError):
            validate_analysis_response(bad_ok)

        bad_ctx = _valid_error_payload()
        bad_ctx['analysis']['status'] = 'needs_context'
        bad_ctx['analysis']['clarification_questions'] = []
        with self.assertRaises(InvalidAIResponseError):
            validate_analysis_response(bad_ctx)

        bad_err = _valid_error_payload()
        bad_err['analysis']['errors'] = []
        with self.assertRaises(InvalidAIResponseError):
            validate_analysis_response(bad_err)

    def test_practice_validation_rules(self):
        valid_practice = {
            'questions': [
                {'difficulty': 'beginner', 'question': 'Q1', 'hint': 'H1', 'sample_answer': 'A1'},
                {'difficulty': 'beginner', 'question': 'Q2', 'hint': 'H2', 'sample_answer': 'A2'},
                {'difficulty': 'beginner', 'question': 'Q3', 'hint': 'H3', 'sample_answer': 'A3'},
            ]
        }
        self.assertEqual(len(validate_practice_response(valid_practice, 'beginner')), 3)

        # Wrong count (2 questions)
        two_q = {'questions': valid_practice['questions'][:2]}
        with self.assertRaises(InvalidAIResponseError):
            validate_practice_response(two_q, 'beginner')

        # Duplicate questions
        dup_q = copy.deepcopy(valid_practice)
        dup_q['questions'][1]['question'] = 'q1'
        with self.assertRaises(InvalidAIResponseError):
            validate_practice_response(dup_q, 'beginner')

        # Difficulty mismatch
        diff_q = copy.deepcopy(valid_practice)
        diff_q['questions'][0]['difficulty'] = 'intermediate'
        with self.assertRaises(InvalidAIResponseError):
            validate_practice_response(diff_q, 'beginner')

        # Hint equals sample_answer
        same_q = copy.deepcopy(valid_practice)
        same_q['questions'][0]['hint'] = 'A1'
        with self.assertRaises(InvalidAIResponseError):
            validate_practice_response(same_q, 'beginner')

    def test_validate_submission_input_preserves_indentation(self):
        cleaned = validate_submission_input({
            'language': 'python',
            'code_snippet': 'def add(a, b):\n    return a + b',
            'error_message': '   ',
            'question': None,
        })
        self.assertEqual(cleaned['code_snippet'], 'def add(a, b):\n    return a + b')
        self.assertIsNone(cleaned['error_message'])
        self.assertIsNone(cleaned['question'])

    def test_deterministic_error_line_verification_tests_a_through_h(self):
        js_code = '\n'.join([
            '// Calculate order total',
            'let quantity = 2;',
            'let price = 50;',
            '',
            '',
            '// Compute sum',
            '',
            'const tax = 5;',
            'let total = quantity + prica;',
            'console.log(total);',
        ])

        # Test A: Actual error line 9, AI returns line 5 (empty), exact source_line matches line 9 -> 9
        payload_a = _valid_error_payload()
        payload_a['language'] = 'javascript'
        payload_a['analysis']['errors'] = [{
            'line': 5,
            'source_line': 'let total = quantity + prica;',
            'type': 'runtime_error',
            'problem': 'prica is not defined',
            'cause': 'The referenced variable is undefined.',
        }]
        res_a = verify_error_lines(validate_analysis_response(payload_a), js_code)
        self.assertEqual(res_a['analysis']['errors'][0]['line'], 9)
        self.assertNotIn('source_line', res_a['analysis']['errors'][0])

        # Test B: Actual error line 9, AI returns line 6 (comment), exact source_line matches line 9 -> 9
        payload_b = copy.deepcopy(payload_a)
        payload_b['analysis']['errors'][0]['line'] = 6
        res_b = verify_error_lines(validate_analysis_response(payload_b), js_code)
        self.assertEqual(res_b['analysis']['errors'][0]['line'], 9)

        # Test C: Multiple identical source statements, AI location cannot be verified -> None
        dup_code = 'let x = y;\nlet a = 1;\nlet x = y;'
        payload_c = copy.deepcopy(payload_a)
        payload_c['analysis']['errors'][0]['line'] = 2
        payload_c['analysis']['errors'][0]['source_line'] = 'let x = y;'
        res_c = verify_error_lines(validate_analysis_response(payload_c), dup_code)
        self.assertIsNone(res_c['analysis']['errors'][0]['line'])

        # Test D: Source statement does not exist -> None (no fabricated location)
        payload_d = copy.deepcopy(payload_a)
        payload_d['analysis']['errors'][0]['line'] = 2
        payload_d['analysis']['errors'][0]['source_line'] = 'non_existent_statement();'
        res_d = verify_error_lines(validate_analysis_response(payload_d), js_code)
        self.assertIsNone(res_d['analysis']['errors'][0]['line'])

        # Test E: Blank lines, indentation, comments preserve original positions
        indented_py = '\n# comment\n\n    print(nums[3])\n'
        payload_e = copy.deepcopy(payload_a)
        payload_e['language'] = 'python'
        payload_e['analysis']['errors'][0]['line'] = 1
        payload_e['analysis']['errors'][0]['source_line'] = 'print(nums[3])'
        res_e = verify_error_lines(validate_analysis_response(payload_e), indented_py)
        self.assertEqual(res_e['analysis']['errors'][0]['line'], 4)

        # Test F: Java, JavaScript, Python submissions verified
        java_code = 'public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hi")\n    }\n}'
        payload_f = copy.deepcopy(payload_a)
        payload_f['language'] = 'java'
        payload_f['analysis']['errors'][0]['line'] = 1
        payload_f['analysis']['errors'][0]['source_line'] = 'System.out.println("Hi")'
        res_f = verify_error_lines(validate_analysis_response(payload_f), java_code)
        self.assertEqual(res_f['analysis']['errors'][0]['line'], 3)

        # Test G: Corrected example hidden (cleared) for error_detected responses
        payload_g = copy.deepcopy(payload_a)
        payload_g['analysis']['example_code'] = 'let total = quantity + price;'
        res_g = verify_error_lines(validate_analysis_response(payload_g), js_code)
        self.assertEqual(res_g['analysis']['example_code'], '')

        # Test H: Existing saved sessions without source_line remain compatible
        legacy_payload = _valid_error_payload()
        res_h = verify_error_lines(validate_analysis_response(legacy_payload), 'nums = [1, 2, 3]\nprint(nums[3])')
        self.assertEqual(res_h['analysis']['errors'][0]['line'], 2)
