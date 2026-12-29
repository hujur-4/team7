# CodeMentor design decisions

We chose one editor because a student may have only an error message or may need to explain what their program should do. Three optional fields cover all seven nonempty combinations. Django checks the input limits and preserves indentation so that Python code and source lines remain meaningful.

The backend chooses prompt instructions for the supplied fields. It sends code and comments as untrusted data and asks the model for structured JSON. Four response types distinguish likely errors, correct code, missing context and conceptual questions. Separate controls let the student try a hint before choosing to see a correction.

The model estimates difficulty from the concept and reasoning the task requires. Students can change the saved label to beginner, intermediate or advanced. This updates history without another model request. We store the analysis as JSON and link practice questions to their session so learners can reopen earlier work.

Django rejects invalid submissions with HTTP 400. A failed AI call or unusable response returns 502. We left out code execution, accounts and automatic grading to keep the project focused on one learner.

Live testing exposed two priorities. Debugging steps sometimes gave away the correction, and one response predicted what a repaired program would print. We would check every visible explanation for premature answers and reserve predicted output for the original snippet.
