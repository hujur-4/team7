import { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  BookOpen,
  CheckCircle2,
  Code2,
  HelpCircle,
  Lightbulb,
  ListChecks,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';

const KNOWN_STATUSES = [
  'error_detected',
  'no_error_found',
  'needs_context',
  'concept_explanation',
];

const DIFFICULTY_LABELS = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

const CLARIFICATION_SEPARATOR = '\n\nAdditional context: ';
const QUESTION_MAX = 500;

function formatDifficulty(diff) {
  return DIFFICULTY_LABELS[diff] || 'Beginner';
}

function AnalysisResult({
  session,
  originalQuestion,
  onContinueAnalysis,
  continueLoading,
  onGeneratePractice,
  practiceLoading,
  practiceError,
  hasPracticeQuestions,
  onScrollToPractice,
  onUpdateFeedback,
  feedbackLoading,
  feedbackStatus,
  feedbackError,
  onUpdateDifficulty,
  difficultyLoading,
  difficultyStatus,
  difficultyError,
}) {
  // Independent local disclosure state (reset via React key={session.id} in parent)
  const [showHints, setShowHints] = useState(false);
  const [showCorrection, setShowCorrection] = useState(false);
  const [clarification, setClarification] = useState('');
  const [clarificationError, setClarificationError] = useState('');

  const analysis = session && session.analysis;
  const status = analysis && analysis.status;

  if (!analysis || !KNOWN_STATUSES.includes(status)) {
    return (
      <section className="cm-panel bg-white h-100" aria-label="AI Mentor">
        <div className="d-flex align-items-center gap-2 mb-3">
          <Sparkles size={20} strokeWidth={2} className="text-primary" aria-hidden="true" />
          <h2 className="cm-panel-title mb-0">AI Mentor</h2>
        </div>
        <div className="alert alert-danger d-flex align-items-center gap-2 mb-0" role="alert">
          <AlertTriangle size={18} strokeWidth={2} aria-hidden="true" />
          <span>
            Received an unexpected analysis format from the server. Please try
            analyzing again.
          </span>
        </div>
      </section>
    );
  }

  const errors = Array.isArray(analysis.errors) ? analysis.errors : [];
  const hints = Array.isArray(analysis.hints) ? analysis.hints : [];
  const debuggingSteps = Array.isArray(analysis.debugging_steps)
    ? analysis.debugging_steps
    : [];
  const missingInfo = Array.isArray(analysis.missing_information)
    ? analysis.missing_information
    : [];
  const clarificationQuestions = Array.isArray(analysis.clarification_questions)
    ? analysis.clarification_questions
    : [];

  const hasPredictedOutput =
    analysis.predicted_output !== null &&
    analysis.predicted_output !== undefined &&
    String(analysis.predicted_output) !== '';

  const hasCorrectedCode =
    typeof analysis.corrected_code === 'string' &&
    analysis.corrected_code.trim().length > 0;

  const hasExampleCode =
    typeof analysis.example_code === 'string' &&
    analysis.example_code.trim().length > 0;

  // Compute remaining characters for clarification so combined question stays <= 500
  const baseQuestion = (originalQuestion || '').trim();
  const reservedLength = baseQuestion
    ? baseQuestion.length + CLARIFICATION_SEPARATOR.length
    : 0;
  const maxClarificationLength = Math.max(0, QUESTION_MAX - reservedLength);
  const clarificationOverLimit = clarification.length > maxClarificationLength;
  const remainingClarificationChars =
    maxClarificationLength - clarification.length;

  function handleContinueSubmit(e) {
    e.preventDefault();
    const trimmed = clarification.trim();
    if (!trimmed) {
      setClarificationError(
        'Please describe what you expected or add missing details before continuing.'
      );
      return;
    }
    if (clarificationOverLimit) {
      setClarificationError(
        `Combined question and clarification cannot exceed ${QUESTION_MAX} characters.`
      );
      return;
    }
    setClarificationError('');
    const combinedQuestion = baseQuestion
      ? `${baseQuestion}${CLARIFICATION_SEPARATOR}${trimmed}`
      : trimmed;
    onContinueAnalysis(combinedQuestion);
  }

  const firstError = errors[0] || null;
  const primaryErrorLine =
    firstError && typeof firstError.line === 'number' ? firstError.line : null;

  return (
    <section className="cm-panel bg-white h-100" aria-label="AI Mentor">
      {/* Header: AI Mentor + Editable Difficulty Dropdown */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div className="d-inline-flex align-items-center gap-2">
          <Sparkles
            size={20}
            strokeWidth={2}
            className="text-primary"
            aria-hidden="true"
          />
          <h2 className="cm-panel-title mb-0">AI Mentor</h2>
        </div>

        <div className="d-inline-flex align-items-center gap-2">
          <label htmlFor="session-difficulty-select" className="visually-hidden">
            Session difficulty
          </label>
          <select
            id="session-difficulty-select"
            value={session.difficulty || 'beginner'}
            onChange={(e) => onUpdateDifficulty(e.target.value)}
            disabled={difficultyLoading}
            className={`form-select form-select-sm cm-diff-select cm-diff-${
              session.difficulty || 'beginner'
            }`}
            aria-label="Difficulty level"
          >
            <option value="beginner">{formatDifficulty('beginner')}</option>
            <option value="intermediate">{formatDifficulty('intermediate')}</option>
            <option value="advanced">{formatDifficulty('advanced')}</option>
          </select>
        </div>
      </div>

      {difficultyStatus && (
        <div className="small text-success fw-semibold mb-2" role="status">
          {difficultyStatus}
        </div>
      )}
      {difficultyError && (
        <div className="alert alert-danger py-2 px-3 small mb-3" role="alert">
          {difficultyError}
        </div>
      )}

      {/* Status Banner */}
      {status === 'error_detected' && (
        <div className="cm-status-banner cm-status-error mb-3" role="status">
          <AlertTriangle size={18} strokeWidth={2} aria-hidden="true" />
          <span>
            {primaryErrorLine
              ? `Likely error on line ${primaryErrorLine}`
              : 'Likely issue detected'}
          </span>
        </div>
      )}

      {status === 'no_error_found' && (
        <div className="cm-status-banner cm-status-success mb-3" role="status">
          <CheckCircle2 size={18} strokeWidth={2} aria-hidden="true" />
          <span>No error found</span>
        </div>
      )}

      {status === 'needs_context' && (
        <div className="cm-status-banner cm-status-warning mb-3" role="status">
          <HelpCircle size={18} strokeWidth={2} aria-hidden="true" />
          <span>More information needed</span>
        </div>
      )}

      {status === 'concept_explanation' && (
        <div className="cm-status-banner cm-status-info mb-3" role="status">
          <BookOpen size={18} strokeWidth={2} aria-hidden="true" />
          <span>Concept explanation</span>
        </div>
      )}

      {/* Session Title / Problem Heading */}
      <h3 className="cm-result-heading mb-2">{session.title}</h3>

      {/* Concept Pill */}
      {analysis.concept && (
        <p className="cm-concept-tag mb-3">
          Concept &middot; <strong>{analysis.concept}</strong>
        </p>
      )}

      {/* Program Summary */}
      {analysis.program_summary && (
        <p className="cm-result-summary mb-3">{analysis.program_summary}</p>
      )}

      {/* Error List for error_detected */}
      {status === 'error_detected' && errors.length > 0 && (
        <div className="cm-errors-list mb-3">
          {errors.map((err, index) => (
            <div key={index} className="cm-error-item">
              <div className="d-flex align-items-center justify-content-between gap-2 mb-1">
                <strong className="cm-error-problem">{err.problem}</strong>
                {err.line !== null && err.line !== undefined && (
                  <span className="cm-line-badge">Line {err.line}</span>
                )}
              </div>
              <p className="cm-error-cause mb-0">{err.cause}</p>
            </div>
          ))}
        </div>
      )}

      {/* Beginner-friendly Explanation (preserved paragraphs/line breaks) */}
      {analysis.explanation && (
        <div className="cm-explanation-text mb-3">{analysis.explanation}</div>
      )}

      {/* Predicted / Expected Output (never labeled as verified execution) */}
      {hasPredictedOutput && (
        <div className="cm-output-box mb-3">
          <div className="cm-output-label">Expected output</div>
          <pre className="cm-output-pre cm-mono mb-0">
            <code>{String(analysis.predicted_output)}</code>
          </pre>
        </div>
      )}

      {/* Illustrative / Example Code (never shown for error_detected) */}
      {status !== 'error_detected' && hasExampleCode && (
        <div className="mb-3">
          <div className="cm-section-sublabel mb-2">Example code</div>
          <pre className="cm-dark-code-block cm-mono mb-0">
            <code>{analysis.example_code}</code>
          </pre>
        </div>
      )}

      {/* Debugging Steps */}
      {debuggingSteps.length > 0 && (
        <div className="mb-3">
          <div className="cm-section-sublabel mb-2">Debugging steps</div>
          <ul className="cm-steps-list mb-0">
            {debuggingSteps.map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Needs Context: Missing Info + Clarification Questions + Continue Form */}
      {status === 'needs_context' && (
        <div className="cm-clarification-box mt-3">
          {missingInfo.length > 0 && (
            <div className="mb-2">
              <div className="cm-section-sublabel mb-1">Missing details</div>
              <ul className="cm-steps-list mb-0">
                {missingInfo.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {clarificationQuestions.length > 0 && (
            <div className="mb-3">
              <div className="cm-section-sublabel mb-1">
                Please clarify
              </div>
              <ul className="cm-steps-list mb-0">
                {clarificationQuestions.map((q, idx) => (
                  <li key={idx}>{q}</li>
                ))}
              </ul>
            </div>
          )}

          <form onSubmit={handleContinueSubmit} noValidate>
            <div className="d-flex align-items-center justify-content-between mb-1">
              <label
                htmlFor="clarification-input"
                className="cm-field-label mb-0"
              >
                Expected result or goal
              </label>
              <span
                className={`cm-char-counter ${
                  clarificationOverLimit ? 'cm-char-counter-error' : ''
                }`}
              >
                {remainingClarificationChars} chars left
              </span>
            </div>

            <textarea
              id="clarification-input"
              rows={3}
              className={`form-control mb-2 ${
                clarificationError || clarificationOverLimit ? 'is-invalid' : ''
              }`}
              placeholder="Describe what you wanted the program to do..."
              value={clarification}
              onChange={(e) => {
                setClarification(e.target.value);
                if (clarificationError) setClarificationError('');
              }}
              disabled={continueLoading}
            />

            {clarificationError && (
              <div className="cm-field-error mb-2" role="alert">
                {clarificationError}
              </div>
            )}

            <button
              type="submit"
              disabled={continueLoading || clarificationOverLimit}
              className="btn btn-primary btn-cm-sm d-inline-flex align-items-center gap-2 fw-semibold"
            >
              {continueLoading ? (
                <>
                  <span
                    className="spinner-border spinner-border-sm"
                    role="status"
                    aria-hidden="true"
                  />
                  <span>Continuing...</span>
                </>
              ) : (
                <>
                  <Sparkles size={15} strokeWidth={2} aria-hidden="true" />
                  <span>Continue analysis</span>
                </>
              )}
            </button>
          </form>
        </div>
      )}

      {/* Key Takeaway */}
      {analysis.key_takeaway && (
        <div className="cm-takeaway-box mt-3 mb-3">
          <strong>Key takeaway:</strong> {analysis.key_takeaway}
        </div>
      )}

      {/* Independent Hint & Correction Controls (never call API) */}
      {(hints.length > 0 || hasCorrectedCode) && (
        <div className="cm-reveal-controls mt-3">
          <div className="d-flex flex-wrap gap-2 mb-3">
            {hints.length > 0 && (
              <button
                type="button"
                onClick={() => setShowHints((prev) => !prev)}
                aria-expanded={showHints}
                className="btn btn-outline-primary btn-cm-sm d-inline-flex align-items-center gap-2 fw-semibold"
              >
                <Lightbulb size={16} strokeWidth={2} aria-hidden="true" />
                <span>{showHints ? 'Hide hint' : 'Show hint'}</span>
              </button>
            )}

            {hasCorrectedCode && (
              <button
                type="button"
                onClick={() => setShowCorrection((prev) => !prev)}
                aria-expanded={showCorrection}
                className="btn btn-outline-secondary btn-cm-sm d-inline-flex align-items-center gap-2 fw-semibold"
              >
                <Code2 size={16} strokeWidth={2} aria-hidden="true" />
                <span>
                  {showCorrection ? 'Hide correction' : 'Reveal correction'}
                </span>
              </button>
            )}
          </div>

          {showHints && hints.length > 0 && (
            <div className="cm-hint-box mb-3">
              <div className="cm-section-sublabel mb-2">Hints</div>
              <ol className="cm-steps-list mb-0">
                {hints.map((hint, idx) => (
                  <li key={idx}>{hint}</li>
                ))}
              </ol>
            </div>
          )}

          {showCorrection && hasCorrectedCode && (
            <div className="mb-3">
              <div className="cm-section-sublabel mb-2">
                Suggested correction
              </div>
              <pre className="cm-dark-code-block cm-mono mb-0">
                <code>{analysis.corrected_code}</code>
              </pre>
            </div>
          )}
        </div>
      )}

      {/* Practice Generation Action (not shown during needs_context) */}
      {status !== 'needs_context' && (
        <div className="pt-3 mt-3 border-top">
          {practiceError && (
            <div
              className="alert alert-danger d-flex align-items-center gap-2 mb-3"
              role="alert"
            >
              <AlertTriangle size={17} strokeWidth={2} aria-hidden="true" />
              <span>{practiceError}</span>
            </div>
          )}

          {hasPracticeQuestions ? (
            <button
              type="button"
              onClick={onScrollToPractice}
              className="btn btn-outline-primary btn-cm-sm d-inline-flex align-items-center gap-2 fw-semibold"
            >
              <ArrowDown size={16} strokeWidth={2} aria-hidden="true" />
              <span>View practice questions</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onGeneratePractice}
              disabled={practiceLoading}
              className="btn btn-primary btn-cm-sm d-inline-flex align-items-center gap-2 fw-semibold"
            >
              {practiceLoading ? (
                <>
                  <span
                    className="spinner-border spinner-border-sm"
                    role="status"
                    aria-hidden="true"
                  />
                  <span>Generating questions...</span>
                </>
              ) : (
                <>
                  <ListChecks size={16} strokeWidth={2} aria-hidden="true" />
                  <span>Generate 3 practice questions</span>
                </>
              )}
            </button>
          )}
        </div>
      )}

      {/* Helpful Feedback Control ("Was this helpful?") */}
      <div className="pt-3 mt-3 border-top">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
          <span className="cm-feedback-label">Was this helpful?</span>
          <div className="d-inline-flex align-items-center gap-2">
            <button
              type="button"
              onClick={() => onUpdateFeedback(true)}
              disabled={feedbackLoading}
              aria-pressed={session.helpful === true}
              aria-label="Helpful"
              className={`btn btn-sm d-inline-flex align-items-center gap-1 ${
                session.helpful === true
                  ? 'btn-primary'
                  : 'btn-outline-secondary'
              }`}
            >
              <ThumbsUp size={15} strokeWidth={2} aria-hidden="true" />
              <span>Yes</span>
            </button>

            <button
              type="button"
              onClick={() => onUpdateFeedback(false)}
              disabled={feedbackLoading}
              aria-pressed={session.helpful === false}
              aria-label="Not helpful"
              className={`btn btn-sm d-inline-flex align-items-center gap-1 ${
                session.helpful === false
                  ? 'btn-danger'
                  : 'btn-outline-secondary'
              }`}
            >
              <ThumbsDown size={15} strokeWidth={2} aria-hidden="true" />
              <span>No</span>
            </button>
          </div>
        </div>

        {feedbackStatus && (
          <div className="small text-success fw-semibold mt-2" role="status">
            {feedbackStatus}
          </div>
        )}
        {feedbackError && (
          <div className="alert alert-danger py-2 px-3 small mt-2 mb-0" role="alert">
            {feedbackError}
          </div>
        )}
      </div>
    </section>
  );
}

export default AnalysisResult;
