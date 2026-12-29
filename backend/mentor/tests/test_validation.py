from django.test import SimpleTestCase

from mentor.serializers import SessionUpdateSerializer, SubmissionSerializer


class SubmissionSerializerTests(SimpleTestCase):
    def test_all_seven_combinations_are_valid(self):
        combos = [
            {'language': 'python', 'code_snippet': 'print(1)'},
            {'language': 'python', 'error_message': 'NameError: x'},
            {'language': 'python', 'question': 'What is a loop?'},
            {'language': 'python', 'code_snippet': 'print(1/0)', 'error_message': 'ZeroDivisionError'},
            {'language': 'python', 'code_snippet': 'print(10 - 20)', 'question': 'Why -10?'},
            {'language': 'python', 'error_message': 'TypeError', 'question': 'Why failed?'},
            {
                'language': 'python',
                'code_snippet': 'print(1/0)',
                'error_message': 'ZeroDivisionError',
                'question': 'Why?',
            },
        ]
        for payload in combos:
            s = SubmissionSerializer(data=payload)
            self.assertTrue(s.is_valid(), msg=f'Failed for {payload}: {s.errors}')

    def test_preserves_indentation_and_blank_lines(self):
        code = '\n    def add(a, b):\n\n        return a + b\n'
        s = SubmissionSerializer(data={'language': 'python', 'code_snippet': code})
        self.assertTrue(s.is_valid(), msg=s.errors)
        self.assertEqual(s.validated_data['code_snippet'], code)

    def test_rejects_empty_and_whitespace_only(self):
        for payload in [
            {},
            {'language': 'python'},
            {'language': 'python', 'code_snippet': None, 'error_message': None, 'question': None},
            {'language': 'python', 'code_snippet': '   \n\t  ', 'error_message': '', 'question': '  '},
        ]:
            s = SubmissionSerializer(data=payload)
            self.assertFalse(s.is_valid(), msg=f'Should reject {payload}')

    def test_enforces_exact_character_limits(self):
        ok = SubmissionSerializer(data={'language': 'python', 'code_snippet': 'a' * 5000})
        self.assertTrue(ok.is_valid(), msg=ok.errors)

        too_long_code = SubmissionSerializer(data={'language': 'python', 'code_snippet': 'a' * 5001})
        self.assertFalse(too_long_code.is_valid())

        too_long_err = SubmissionSerializer(data={'language': 'python', 'error_message': 'e' * 2001})
        self.assertFalse(too_long_err.is_valid())

        too_long_q = SubmissionSerializer(data={'language': 'python', 'question': 'q' * 501})
        self.assertFalse(too_long_q.is_valid())

    def test_rejects_invalid_language_types_and_extra_fields(self):
        self.assertFalse(SubmissionSerializer(data={'language': 'ruby', 'code_snippet': 'puts 1'}).is_valid())
        self.assertFalse(SubmissionSerializer(data={'language': 'python', 'code_snippet': 123}).is_valid())
        self.assertFalse(
            SubmissionSerializer(data={'language': 'python', 'code_snippet': 'x=1', 'extra': 'no'}).is_valid()
        )


class SessionUpdateSerializerTests(SimpleTestCase):
    def test_allows_helpful_and_difficulty_only(self):
        for payload in [
            {'helpful': True},
            {'helpful': False},
            {'helpful': None},
            {'difficulty': 'intermediate'},
            {'helpful': True, 'difficulty': 'advanced'},
        ]:
            s = SessionUpdateSerializer(data=payload, partial=True)
            self.assertTrue(s.is_valid(), msg=s.errors)

    def test_rejects_protected_fields_and_invalid_values(self):
        for payload in [
            {},
            {'title': 'Hacked'},
            {'language': 'java'},
            {'code_snippet': 'x = 1'},
            {'analysis': {}},
            {'helpful': 'yes'},
            {'difficulty': 'expert'},
        ]:
            s = SessionUpdateSerializer(data=payload, partial=True)
            self.assertFalse(s.is_valid(), msg=f'Should reject {payload}')
