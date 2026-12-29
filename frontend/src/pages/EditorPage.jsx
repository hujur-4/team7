import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Code2,
  History,
  Info,
  MessageSquare,
  Plus,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  analyzeCode,
  deleteSession,
  generatePractice,
  getFriendlyApiError,
  getHistory,
  getSession,
  updateSession,
} from '../api.js';
import AnalysisResult from '../components/AnalysisResult.jsx';
import HistorySidebar from '../components/HistorySidebar.jsx';
import PracticeQuestions from '../components/PracticeQuestions.jsx';

const CODE_MAX = 5000;
const ERROR_MAX = 2000;
const QUESTION_MAX = 500;

const LANGUAGES = [
  { value: 'auto', label: 'Auto-detect' },
  { value: 'python', label: 'Python' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'java', label: 'Java' },
];

function EditorPage() {
  const { id: routeSessionId } = useParams();
  const navigate = useNavigate();

  // Unified submission state
  const [language, setLanguage] = useState('auto');
  const [code, setCode] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');

  // Post-analysis session & practice state
  const [session, setSession] = useState(null);
  const [submittedSnapshot, setSubmittedSnapshot] = useState(null);
  const [showCodeField, setShowCodeField] = useState(true);
  const [showErrorField, setShowErrorField] = useState(true);
  const [showQuestionField, setShowQuestionField] = useState(true);
  const [sessionLoading, setSessionLoading] = useState(false);
  const [sessionNotFound, setSessionNotFound] = useState(false);

  const [practiceQuestions, setPracticeQuestions] = useState([]);
  const [practiceLoading, setPracticeLoading] = useState(false);
  const [practiceError, setPracticeError] = useState('');

  // Feedback & difficulty update states
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackStatus, setFeedbackStatus] = useState('');
  const [feedbackError, setFeedbackError] = useState('');
  const [difficultyLoading, setDifficultyLoading] = useState(false);
  const [difficultyStatus, setDifficultyStatus] = useState('');
  const [difficultyError, setDifficultyError] = useState('');

  // History sidebar state
  const [historyOpen, setHistoryOpen] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [languageFilter, setLanguageFilter] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('');
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [historyNotice, setHistoryNotice] = useState('');

  // Delete confirmation modal state
  const [sessionToDelete, setSessionToDelete] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const lineNumbersRef = useRef(null);
  const activeRequestIdRef = useRef(0);
  const historyRequestIdRef = useRef(0);
  const sessionRequestIdRef = useRef(0);

  // Derived validation state (never trim submitted code itself)
  const hasInput = Boolean(
    code.trim() || errorMessage.trim() || question.trim()
  );
  const codeOverLimit = code.length > CODE_MAX;
  const errorOverLimit = errorMessage.length > ERROR_MAX;
  const questionOverLimit = question.length > QUESTION_MAX;
  const hasLimitError = codeOverLimit || errorOverLimit || questionOverLimit;
  const canSubmit = hasInput && !hasLimitError && !loading;

  // Compute 1-based line numbers for display only (never submitted)
  const lineCount = Math.max(1, code.split('\n').length);
  const lineNumbers = Array.from({ length: lineCount }, (_, idx) => idx + 1);

  const inputsEditedSinceAnalysis = Boolean(
    submittedSnapshot &&
      (submittedSnapshot.language !== language ||
        submittedSnapshot.code !== code ||
        submittedSnapshot.errorMessage !== errorMessage ||
        submittedSnapshot.question !== question)
  );

  // Valid 1-based error lines for subtle gutter/line highlight
  const highlightedErrorLines = new Set(
    !inputsEditedSinceAnalysis &&
      session?.analysis?.status === 'error_detected' &&
      Array.isArray(session.analysis.errors)
      ? session.analysis.errors
          .map((err) => err?.line)
          .filter(
            (ln) =>
              typeof ln === 'number' &&
              Number.isInteger(ln) &&
              ln >= 1 &&
              ln <= lineCount
          )
      : []
  );

  const applyRestoredSession = useCallback((data) => {
    const nextLang = data.language || 'auto';
    const nextCode = data.code_snippet || '';
    const nextErr = data.error_message || '';
    const nextQ = data.question || '';

    setLanguage(nextLang);
    setCode(nextCode);
    setErrorMessage(nextErr);
    setQuestion(nextQ);
    setSession(data);
    setSubmittedSnapshot({
      language: nextLang,
      code: nextCode,
      errorMessage: nextErr,
      question: nextQ,
    });
    setShowCodeField(Boolean(nextCode.trim()));
    setShowErrorField(Boolean(nextErr.trim()));
    setShowQuestionField(Boolean(nextQ.trim()));
    setPracticeQuestions(
      Array.isArray(data.practice_questions) ? data.practice_questions : []
    );
    setPracticeError('');
    setApiError('');
    setSessionNotFound(false);
    setFeedbackStatus('');
    setFeedbackError('');
    setDifficultyStatus('');
    setDifficultyError('');
  }, []);

  const resetToNewEditor = useCallback(() => {
    setLanguage('auto');
    setCode('');
    setErrorMessage('');
    setQuestion('');
    setApiError('');
    setSession(null);
    setSubmittedSnapshot(null);
    setPracticeQuestions([]);
    setPracticeError('');
    setShowCodeField(true);
    setShowErrorField(true);
    setShowQuestionField(true);
    setSessionNotFound(false);
    setFeedbackStatus('');
    setFeedbackError('');
    setDifficultyStatus('');
    setDifficultyError('');
  }, []);

  // Load history list from Django (MySQL source of truth, zero AI calls)
  const loadHistory = useCallback(
    async (langVal = languageFilter, diffVal = difficultyFilter) => {
      const reqId = historyRequestIdRef.current + 1;
      historyRequestIdRef.current = reqId;
      setHistoryLoading(true);
      setHistoryError('');

      try {
        const data = await getHistory({
          language: langVal,
          difficulty: diffVal,
        });
        if (historyRequestIdRef.current !== reqId) return;
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.results)
          ? data.results
          : [];
        setSessions(list);
      } catch (err) {
        if (historyRequestIdRef.current !== reqId) return;
        setHistoryError('Unable to load your history. Please try again.');
      } finally {
        if (historyRequestIdRef.current === reqId) {
          setHistoryLoading(false);
        }
      }
    },
    [languageFilter, difficultyFilter]
  );

  // Fetch history whenever sidebar is opened or filters change while open
  useEffect(() => {
    if (historyOpen) {
      loadHistory(languageFilter, difficultyFilter);
    }
  }, [historyOpen, languageFilter, difficultyFilter, loadHistory]);

  // Restore saved session on /editor/:id without calling AI (skip if already loaded)
  useEffect(() => {
    if (!routeSessionId) {
      setSessionNotFound(false);
      return;
    }
    if (session && String(session.id) === String(routeSessionId)) {
      return;
    }

    const reqId = sessionRequestIdRef.current + 1;
    sessionRequestIdRef.current = reqId;
    setSessionLoading(true);
    setSessionNotFound(false);
    setApiError('');

    getSession(routeSessionId)
      .then((data) => {
        if (sessionRequestIdRef.current !== reqId) return;
        applyRestoredSession(data);
      })
      .catch((err) => {
        if (sessionRequestIdRef.current !== reqId) return;
        if (err?.response?.status === 404) {
          setSession(null);
          setSessionNotFound(true);
        } else {
          setApiError(
            getFriendlyApiError(
              err,
              'Unable to load the saved session. Please try again.'
            )
          );
        }
      })
      .finally(() => {
        if (sessionRequestIdRef.current === reqId) {
          setSessionLoading(false);
        }
      });
  }, [routeSessionId, session, applyRestoredSession]);

  function handleCodeScroll(e) {
    if (lineNumbersRef.current) {
      lineNumbersRef.current.scrollTop = e.target.scrollTop;
    }
  }

  function handleLanguageChange(e) {
    setLanguage(e.target.value);
  }

  function confirmDiscardIfUnsaved() {
    const hasUnsaved = session ? inputsEditedSinceAnalysis : hasInput;
    if (!hasUnsaved) return true;
    return window.confirm(
      'You have unsaved edits in the editor. Discard them and continue?'
    );
  }

  function handleNewSession() {
    if (loading) return;
    if (!confirmDiscardIfUnsaved()) return;
    resetToNewEditor();
    if (window.innerWidth < 992) {
      setHistoryOpen(false);
    }
    if (routeSessionId) {
      navigate('/editor');
    }
  }

  function handleSelectSession(targetId) {
    if (loading) return;
    if (String(targetId) === String(session?.id)) {
      if (window.innerWidth < 992) setHistoryOpen(false);
      return;
    }
    if (!confirmDiscardIfUnsaved()) return;
    if (window.innerWidth < 992) {
      setHistoryOpen(false);
    }
    navigate(`/editor/${targetId}`);
  }

  async function submitAnalysis(overrideQuestion = null) {
    const nextQuestion =
      typeof overrideQuestion === 'string' ? overrideQuestion : question;

    const nextHasInput = Boolean(
      code.trim() || errorMessage.trim() || nextQuestion.trim()
    );
    const nextOverLimit =
      code.length > CODE_MAX ||
      errorMessage.length > ERROR_MAX ||
      nextQuestion.length > QUESTION_MAX;

    if (!nextHasInput || nextOverLimit || loading) return;

    const requestId = activeRequestIdRef.current + 1;
    activeRequestIdRef.current = requestId;

    setLoading(true);
    setApiError('');

    const payload = {
      language,
      code_snippet: code.trim() ? code : null,
      error_message: errorMessage.trim() ? errorMessage : null,
      question: nextQuestion.trim() ? nextQuestion : null,
    };

    try {
      const data = await analyzeCode(payload);
      if (activeRequestIdRef.current !== requestId) return;

      if (!data || typeof data !== 'object' || !data.analysis) {
        setApiError(
          'Something went wrong while analyzing your submission. Please try again.'
        );
        return;
      }

      if (typeof overrideQuestion === 'string') {
        setQuestion(overrideQuestion);
      }
      if (data.language && data.language !== 'auto' && language === 'auto') {
        setLanguage(data.language);
      }

      const finalLang =
        data.language && data.language !== 'auto' && language === 'auto'
          ? data.language
          : language;

      setSession(data);
      setSubmittedSnapshot({
        language: finalLang,
        code,
        errorMessage,
        question: nextQuestion,
      });

      setShowCodeField(Boolean(code.trim()));
      setShowErrorField(Boolean(errorMessage.trim()));
      setShowQuestionField(Boolean(nextQuestion.trim()));

      const existingPractice = Array.isArray(data.practice_questions)
        ? data.practice_questions
        : [];
      setPracticeQuestions(existingPractice);
      setPracticeError('');
      setFeedbackStatus('');
      setFeedbackError('');
      setDifficultyStatus('');
      setDifficultyError('');

      if (data.id) {
        navigate(`/editor/${data.id}`, { replace: true });
      }
      if (historyOpen) {
        loadHistory(languageFilter, difficultyFilter);
      }
    } catch (err) {
      if (activeRequestIdRef.current !== requestId) return;
      setApiError(
        getFriendlyApiError(
          err,
          "We couldn't analyze your submission right now. Please try again later."
        )
      );
    } finally {
      if (activeRequestIdRef.current === requestId) {
        setLoading(false);
      }
    }
  }

  function handleAnalyze(e) {
    e.preventDefault();
    submitAnalysis();
  }

  async function handleGeneratePractice() {
    if (
      !session ||
      !session.id ||
      practiceLoading ||
      practiceQuestions.length > 0
    ) {
      return;
    }

    const sessionIdAtStart = session.id;
    setPracticeLoading(true);
    setPracticeError('');

    try {
      const data = await generatePractice(sessionIdAtStart);
      if (session?.id !== sessionIdAtStart) return;

      const isValidList =
        Array.isArray(data) &&
        data.length === 3 &&
        data.every(
          (q) =>
            q &&
            typeof q.question === 'string' &&
            q.question.trim() &&
            typeof q.hint === 'string' &&
            q.hint.trim() &&
            typeof q.sample_answer === 'string' &&
            q.sample_answer.trim()
        );

      if (!isValidList) {
        setPracticeError(
          "We couldn't generate valid practice questions right now. Please try again."
        );
        return;
      }

      setPracticeQuestions(data);
    } catch (err) {
      if (session?.id !== sessionIdAtStart) return;
      setPracticeError(
        getFriendlyApiError(
          err,
          "We couldn't generate practice questions right now. Please try again later."
        )
      );
    } finally {
      setPracticeLoading(false);
    }
  }

  async function handleFeedback(helpfulVal) {
    if (!session || !session.id || feedbackLoading) return;
    const prevHelpful = session.helpful;
    setFeedbackLoading(true);
    setFeedbackError('');
    setFeedbackStatus('');

    try {
      const updated = await updateSession(session.id, { helpful: helpfulVal });
      setSession((prev) =>
        prev && prev.id === updated.id
          ? { ...prev, helpful: updated.helpful }
          : prev
      );
      setFeedbackStatus('Thanks for your feedback.');
    } catch (err) {
      setSession((prev) => (prev ? { ...prev, helpful: prevHelpful } : prev));
      setFeedbackError(
        getFriendlyApiError(err, 'Unable to save feedback. Please try again.')
      );
    } finally {
      setFeedbackLoading(false);
    }
  }

  async function handleDifficultyChange(nextDifficulty) {
    if (!session || !session.id || difficultyLoading) return;
    const prevDifficulty = session.difficulty;
    if (nextDifficulty === prevDifficulty) return;

    setDifficultyLoading(true);
    setDifficultyError('');
    setDifficultyStatus('');

    try {
      const updated = await updateSession(session.id, {
        difficulty: nextDifficulty,
      });
      setSession((prev) =>
        prev && prev.id === updated.id
          ? { ...prev, difficulty: updated.difficulty }
          : prev
      );
      setDifficultyStatus('Difficulty updated.');

      setSessions((prev) => {
        const mapped = prev.map((item) =>
          item.id === updated.id
            ? { ...item, difficulty: updated.difficulty }
            : item
        );
        if (difficultyFilter) {
          return mapped.filter((item) => item.difficulty === difficultyFilter);
        }
        return mapped;
      });
    } catch (err) {
      setSession((prev) =>
        prev ? { ...prev, difficulty: prevDifficulty } : prev
      );
      setDifficultyError(
        getFriendlyApiError(
          err,
          'Unable to update difficulty. Please try again.'
        )
      );
    } finally {
      setDifficultyLoading(false);
    }
  }

  async function handleDeleteSession() {
    if (!sessionToDelete || deleteLoading) return;
    const targetId = sessionToDelete.id;
    setDeleteLoading(true);
    setDeleteError('');

    try {
      await deleteSession(targetId);
      setSessions((prev) => prev.filter((item) => item.id !== targetId));
      setSessionToDelete(null);
      setHistoryNotice('Session deleted.');

      if (session && Number(session.id) === Number(targetId)) {
        resetToNewEditor();
        navigate('/editor', { replace: true });
      }
    } catch (err) {
      setDeleteError(
        getFriendlyApiError(
          err,
          'Unable to delete this session. Please try again.'
        )
      );
    } finally {
      setDeleteLoading(false);
    }
  }

  function scrollToPractice() {
    const el = document.getElementById('practice-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }

  return (
    <div className="cm-editor-page d-flex flex-column min-vh-100">
      {/* Section 1: Navigation Bar (History on left, Home & Editor on right) */}
      <header className="cm-navbar sticky-top bg-white">
        <nav
          className="container-fluid px-3 px-lg-4 py-3 d-flex align-items-center justify-content-between gap-3"
          aria-label="Editor navigation"
        >
          <div className="d-flex align-items-center gap-3">
            <Link
              to="/"
              className="d-inline-flex align-items-center gap-2 text-decoration-none"
            >
              <span className="cm-brand-badge d-inline-flex align-items-center justify-content-center">
                <Code2 size={20} strokeWidth={2.2} aria-hidden="true" />
              </span>
              <span className="cm-brand-name">CodeMentor</span>
            </Link>

            <span className="cm-nav-separator" aria-hidden="true" />

            <button
              type="button"
              onClick={() => setHistoryOpen((prev) => !prev)}
              aria-expanded={historyOpen}
              aria-label="History"
              className={`btn btn-sm cm-history-toggle d-inline-flex align-items-center gap-2 fw-semibold ${
                historyOpen ? 'cm-history-toggle-open' : ''
              }`}
            >
              <History size={16} strokeWidth={2} aria-hidden="true" />
              <span className="d-none d-sm-inline">History</span>
            </button>
          </div>

          <div className="d-flex align-items-center gap-3 gap-md-4">
            <Link to="/" className="cm-nav-link">
              Home
            </Link>
            <Link
              to="/editor"
              onClick={(e) => {
                if (!routeSessionId && !session) return;
                e.preventDefault();
                handleNewSession();
              }}
              className="cm-nav-link cm-nav-link-active"
              aria-current="page"
            >
              Editor
            </Link>
          </div>
        </nav>
      </header>

      {/* Workspace Body: Collapsible History Sidebar + Main Editor/Results */}
      <div className="cm-workspace-shell flex-grow-1 d-flex">
        <HistorySidebar
          isOpen={historyOpen}
          onClose={() => setHistoryOpen(false)}
          sessions={sessions}
          activeSessionId={session?.id || routeSessionId}
          languageFilter={languageFilter}
          difficultyFilter={difficultyFilter}
          onLanguageFilterChange={setLanguageFilter}
          onDifficultyFilterChange={setDifficultyFilter}
          onClearFilters={() => {
            setLanguageFilter('');
            setDifficultyFilter('');
          }}
          onSelectSession={handleSelectSession}
          onNewSession={handleNewSession}
          onRetry={() => loadHistory(languageFilter, difficultyFilter)}
          loading={historyLoading}
          error={historyError}
          sessionToDelete={sessionToDelete}
          onRequestDelete={(item) => {
            setDeleteError('');
            setSessionToDelete(item);
          }}
          onCancelDelete={() => {
            if (!deleteLoading) {
              setSessionToDelete(null);
              setDeleteError('');
            }
          }}
          onConfirmDelete={handleDeleteSession}
          deleteLoading={deleteLoading}
          deleteError={deleteError}
        />

        <main className="cm-workspace-main flex-grow-1 py-4 py-md-5">
          <div className="container">
            {historyNotice && (
              <div
                className="alert alert-success alert-dismissible fade show py-2 px-3 small mb-4"
                role="status"
              >
                <span>{historyNotice}</span>
                <button
                  type="button"
                  className="btn-close btn-sm"
                  aria-label="Close notification"
                  onClick={() => setHistoryNotice('')}
                />
              </div>
            )}

            {sessionLoading ? (
              <div className="text-center py-5">
                <div
                  className="spinner-border text-primary mb-3"
                  role="status"
                  aria-hidden="true"
                />
                <p className="text-secondary mb-0">
                  Loading saved session...
                </p>
              </div>
            ) : sessionNotFound ? (
              <div className="cm-panel bg-white text-center py-5 mx-auto" style={{ maxWidth: '520px' }}>
                <h1 className="h4 fw-bold mb-2">
                  This session could not be found.
                </h1>
                <p className="text-secondary mb-4">
                  It may have been deleted.
                </p>
                <button
                  type="button"
                  onClick={handleNewSession}
                  className="btn btn-primary btn-cm-sm fw-semibold"
                >
                  Start new session
                </button>
              </div>
            ) : !session ? (
              /* ================= PRE-ANALYSIS: PHASE 8 UNIFIED FORM ================= */
              <>
                <div className="row align-items-end gy-3 mb-4">
                  <div className="col-12 col-md-8">
                    <h1 className="cm-editor-heading mb-2">Code editor</h1>
                    <p className="cm-editor-subheading mb-0">
                      Enter code, an error message, or a question. Use any one,
                      two, or all three.
                    </p>
                  </div>

                  <div className="col-12 col-md-4 d-flex justify-content-md-end">
                    <div className="cm-lang-select-wrap">
                      <label
                        htmlFor="language-select"
                        className="form-label cm-field-label mb-1"
                      >
                        Language
                      </label>
                      <select
                        id="language-select"
                        className="form-select"
                        value={language}
                        onChange={handleLanguageChange}
                        disabled={loading}
                      >
                        {LANGUAGES.map((lang) => (
                          <option key={lang.value} value={lang.value}>
                            {lang.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <form
                  onSubmit={handleAnalyze}
                  noValidate
                  className="cm-editor-card bg-white"
                >
                  <div className="row g-4 align-items-stretch">
                    <div className="col-12 col-lg-7 cm-col-code d-flex flex-column">
                      <div className="d-flex align-items-center justify-content-between mb-2">
                        <label
                          htmlFor="code-snippet-input"
                          className="cm-field-label d-inline-flex align-items-center gap-2 mb-0"
                        >
                          <Code2
                            size={17}
                            strokeWidth={2}
                            className="text-primary"
                            aria-hidden="true"
                          />
                          <span>Code snippet</span>
                        </label>
                        <span
                          className={`cm-char-counter ${
                            codeOverLimit ? 'cm-char-counter-error' : ''
                          }`}
                          aria-live="polite"
                        >
                          {code.length.toLocaleString()} / 5,000
                        </span>
                      </div>

                      <div
                        className={`cm-code-box flex-grow-1 ${
                          codeOverLimit ? 'cm-code-box-invalid' : ''
                        }`}
                      >
                        <div
                          ref={lineNumbersRef}
                          className="cm-code-gutter cm-mono"
                          aria-hidden="true"
                        >
                          {lineNumbers.map((num) => (
                            <div key={num} className="cm-gutter-num">
                              {num}
                            </div>
                          ))}
                        </div>
                        <textarea
                          id="code-snippet-input"
                          className="cm-code-textarea cm-mono"
                          placeholder="Paste your code here..."
                          value={code}
                          onChange={(e) => setCode(e.target.value)}
                          onScroll={handleCodeScroll}
                          disabled={loading}
                          spellCheck={false}
                          autoCapitalize="off"
                          autoComplete="off"
                          aria-invalid={codeOverLimit}
                          aria-describedby={
                            codeOverLimit ? 'code-limit-error' : undefined
                          }
                        />
                      </div>

                      {codeOverLimit && (
                        <div
                          id="code-limit-error"
                          className="cm-field-error mt-2"
                          role="alert"
                        >
                          Code snippet cannot exceed 5,000 characters.
                        </div>
                      )}
                    </div>

                    <div className="col-12 col-lg-5 cm-col-side d-flex flex-column gap-4">
                      <div className="d-flex flex-column">
                        <div className="d-flex align-items-center justify-content-between mb-2">
                          <label
                            htmlFor="error-message-input"
                            className="cm-field-label d-inline-flex align-items-center gap-2 mb-0"
                          >
                            <AlertTriangle
                              size={17}
                              strokeWidth={2}
                              className="text-primary"
                              aria-hidden="true"
                            />
                            <span>Error message</span>
                          </label>
                          <span
                            className={`cm-char-counter ${
                              errorOverLimit ? 'cm-char-counter-error' : ''
                            }`}
                            aria-live="polite"
                          >
                            {errorMessage.length.toLocaleString()} / 2,000
                          </span>
                        </div>

                        <textarea
                          id="error-message-input"
                          className={`form-control cm-error-textarea cm-mono ${
                            errorOverLimit ? 'is-invalid' : ''
                          }`}
                          rows={5}
                          placeholder="Paste the error message or traceback here..."
                          value={errorMessage}
                          onChange={(e) => setErrorMessage(e.target.value)}
                          disabled={loading}
                          spellCheck={false}
                          aria-invalid={errorOverLimit}
                          aria-describedby={
                            errorOverLimit ? 'error-limit-error' : undefined
                          }
                        />

                        {errorOverLimit && (
                          <div
                            id="error-limit-error"
                            className="cm-field-error mt-2"
                            role="alert"
                          >
                            Error message cannot exceed 2,000 characters.
                          </div>
                        )}
                      </div>

                      <div className="d-flex flex-column flex-grow-1">
                        <div className="d-flex align-items-center justify-content-between mb-2">
                          <label
                            htmlFor="question-input"
                            className="cm-field-label d-inline-flex align-items-center gap-2 mb-0"
                          >
                            <MessageSquare
                              size={17}
                              strokeWidth={2}
                              className="text-primary"
                              aria-hidden="true"
                            />
                            <span>Question</span>
                          </label>
                          <span
                            className={`cm-char-counter ${
                              questionOverLimit ? 'cm-char-counter-error' : ''
                            }`}
                            aria-live="polite"
                          >
                            {question.length.toLocaleString()} / 500
                          </span>
                        </div>

                        <textarea
                          id="question-input"
                          className={`form-control cm-question-textarea flex-grow-1 ${
                            questionOverLimit ? 'is-invalid' : ''
                          }`}
                          rows={5}
                          placeholder="Ask a programming question or describe what you expected your code to do..."
                          value={question}
                          onChange={(e) => setQuestion(e.target.value)}
                          disabled={loading}
                          aria-invalid={questionOverLimit}
                          aria-describedby={
                            questionOverLimit ? 'question-limit-error' : undefined
                          }
                        />

                        {questionOverLimit && (
                          <div
                            id="question-limit-error"
                            className="cm-field-error mt-2"
                            role="alert"
                          >
                            Question cannot exceed 500 characters.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {apiError && (
                    <div
                      className="alert alert-danger d-flex align-items-center gap-2 mt-4 mb-0"
                      role="alert"
                    >
                      <AlertTriangle
                        size={18}
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                      <span>{apiError}</span>
                    </div>
                  )}

                  <hr className="cm-editor-divider my-4" />

                  <div className="d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-3">
                    <p className="cm-ai-disclaimer d-inline-flex align-items-center gap-2 mb-0">
                      <Info size={16} strokeWidth={2} aria-hidden="true" />
                      <span>
                        AI suggests likely causes without running your code.
                      </span>
                    </p>

                    <div className="d-flex flex-wrap align-items-center gap-2 cm-action-buttons">
                      <button
                        type="button"
                        onClick={handleNewSession}
                        disabled={loading}
                        className="btn btn-outline-secondary btn-cm-sm d-inline-flex align-items-center gap-2 fw-semibold"
                      >
                        <RotateCcw
                          size={15}
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                        <span>Clear all</span>
                      </button>

                      <button
                        type="submit"
                        disabled={!canSubmit}
                        className="btn btn-primary btn-cm-sm d-inline-flex align-items-center gap-2 fw-semibold"
                      >
                        {loading ? (
                          <>
                            <span
                              className="spinner-border spinner-border-sm"
                              role="status"
                              aria-hidden="true"
                            />
                            <span>Analyzing...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles
                              size={16}
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                            <span>Analyze</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </form>
              </>
            ) : (
              /* ================= POST-ANALYSIS: SPLIT-SCREEN WORKSPACE ================= */
              <>
                <div className="mb-4">
                  <h1 className="cm-editor-heading mb-2">Analysis</h1>
                  <p className="cm-ai-disclaimer d-inline-flex align-items-center gap-2 mb-0">
                    <Info size={16} strokeWidth={2} aria-hidden="true" />
                    <span>
                      AI suggestions may be incorrect. Your code has not been
                      executed.
                    </span>
                  </p>
                </div>

                <div className="row g-4 align-items-start">
                  {/* LEFT PANEL (~48%): Student's Submission */}
                  <div className="col-12 col-lg-6 cm-col-submission">
                    <section
                      className="cm-panel bg-white"
                      aria-label="Your submission"
                    >
                      <form onSubmit={handleAnalyze} noValidate>
                        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                          <div className="d-inline-flex align-items-center gap-2">
                            <Code2
                              size={20}
                              strokeWidth={2}
                              className="text-primary"
                              aria-hidden="true"
                            />
                            <h2 className="cm-panel-title mb-0">
                              Your submission
                            </h2>
                          </div>

                          <div style={{ minWidth: '160px' }}>
                            <label
                              htmlFor="post-language-select"
                              className="visually-hidden"
                            >
                              Language
                            </label>
                            <select
                              id="post-language-select"
                              className="form-select form-select-sm"
                              value={language}
                              onChange={handleLanguageChange}
                              disabled={loading}
                            >
                              {LANGUAGES.map((lang) => (
                                <option key={lang.value} value={lang.value}>
                                  {lang.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {inputsEditedSinceAnalysis && (
                          <div
                            className="alert alert-info py-2 px-3 small mb-3"
                            role="status"
                          >
                            Inputs edited — the AI Mentor panel currently shows
                            results for your previous submission. Click{' '}
                            <strong>Analyze again</strong> to update.
                          </div>
                        )}

                        {showCodeField && (
                          <div className="mb-3">
                            <div className="d-flex align-items-center justify-content-between mb-1">
                              <label
                                htmlFor="post-code-input"
                                className="cm-field-label mb-0"
                              >
                                Code snippet
                              </label>
                              <span
                                className={`cm-char-counter ${
                                  codeOverLimit ? 'cm-char-counter-error' : ''
                                }`}
                              >
                                {code.length.toLocaleString()} / 5,000
                              </span>
                            </div>

                            <div
                              className={`cm-code-box cm-code-box-compact ${
                                codeOverLimit ? 'cm-code-box-invalid' : ''
                              }`}
                            >
                              <div
                                ref={lineNumbersRef}
                                className="cm-code-gutter cm-mono"
                                aria-hidden="true"
                              >
                                {lineNumbers.map((num) => (
                                  <div
                                    key={num}
                                    className={`cm-gutter-num ${
                                      highlightedErrorLines.has(num)
                                        ? 'cm-gutter-num-error'
                                        : ''
                                    }`}
                                  >
                                    {num}
                                  </div>
                                ))}
                              </div>
                              <textarea
                                id="post-code-input"
                                className="cm-code-textarea cm-code-textarea-compact cm-mono"
                                placeholder="Paste your code here..."
                                value={code}
                                onChange={(e) => setCode(e.target.value)}
                                onScroll={handleCodeScroll}
                                disabled={loading}
                                spellCheck={false}
                                autoCapitalize="off"
                                autoComplete="off"
                              />
                            </div>

                            {codeOverLimit && (
                              <div
                                className="cm-field-error mt-1"
                                role="alert"
                              >
                                Code snippet cannot exceed 5,000 characters.
                              </div>
                            )}
                          </div>
                        )}

                        {showErrorField && (
                          <div className="mb-3">
                            <div className="d-flex align-items-center justify-content-between mb-1">
                              <label
                                htmlFor="post-error-input"
                                className="cm-field-label mb-0"
                              >
                                Error message
                              </label>
                              <span
                                className={`cm-char-counter ${
                                  errorOverLimit ? 'cm-char-counter-error' : ''
                                }`}
                              >
                                {errorMessage.length.toLocaleString()} / 2,000
                              </span>
                            </div>
                            <textarea
                              id="post-error-input"
                              rows={3}
                              className={`form-control cm-error-textarea cm-mono ${
                                errorOverLimit ? 'is-invalid' : ''
                              }`}
                              placeholder="Paste the error message or traceback here..."
                              value={errorMessage}
                              onChange={(e) => setErrorMessage(e.target.value)}
                              disabled={loading}
                              spellCheck={false}
                            />
                            {errorOverLimit && (
                              <div
                                className="cm-field-error mt-1"
                                role="alert"
                              >
                                Error message cannot exceed 2,000 characters.
                              </div>
                            )}
                          </div>
                        )}

                        {showQuestionField && (
                          <div className="mb-3">
                            <div className="d-flex align-items-center justify-content-between mb-1">
                              <label
                                htmlFor="post-question-input"
                                className="cm-field-label mb-0"
                              >
                                Question
                              </label>
                              <span
                                className={`cm-char-counter ${
                                  questionOverLimit
                                    ? 'cm-char-counter-error'
                                    : ''
                                }`}
                              >
                                {question.length.toLocaleString()} / 500
                              </span>
                            </div>
                            <textarea
                              id="post-question-input"
                              rows={3}
                              className={`form-control cm-question-textarea ${
                                questionOverLimit ? 'is-invalid' : ''
                              }`}
                              placeholder="Ask a programming question or describe what you expected..."
                              value={question}
                              onChange={(e) => setQuestion(e.target.value)}
                              disabled={loading}
                            />
                            {questionOverLimit && (
                              <div
                                className="cm-field-error mt-1"
                                role="alert"
                              >
                                Question cannot exceed 500 characters.
                              </div>
                            )}
                          </div>
                        )}

                        {(!showCodeField ||
                          !showErrorField ||
                          !showQuestionField) && (
                          <div className="d-flex flex-wrap gap-2 mb-3">
                            {!showCodeField && (
                              <button
                                type="button"
                                onClick={() => setShowCodeField(true)}
                                className="btn btn-light btn-sm border d-inline-flex align-items-center gap-1"
                              >
                                <Plus size={14} aria-hidden="true" />
                                <span>Add code</span>
                              </button>
                            )}
                            {!showErrorField && (
                              <button
                                type="button"
                                onClick={() => setShowErrorField(true)}
                                className="btn btn-light btn-sm border d-inline-flex align-items-center gap-1"
                              >
                                <Plus size={14} aria-hidden="true" />
                                <span>Add error message</span>
                              </button>
                            )}
                            {!showQuestionField && (
                              <button
                                type="button"
                                onClick={() => setShowQuestionField(true)}
                                className="btn btn-light btn-sm border d-inline-flex align-items-center gap-1"
                              >
                                <Plus size={14} aria-hidden="true" />
                                <span>Add question</span>
                              </button>
                            )}
                          </div>
                        )}

                        {apiError && (
                          <div
                            className="alert alert-danger d-flex align-items-center gap-2 mb-3"
                            role="alert"
                          >
                            <AlertTriangle
                              size={17}
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                            <span>{apiError}</span>
                          </div>
                        )}

                        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pt-2 border-top">
                          <button
                            type="button"
                            onClick={handleNewSession}
                            disabled={loading}
                            className="btn btn-outline-secondary btn-cm-sm d-inline-flex align-items-center gap-2 fw-semibold"
                          >
                            <RotateCcw
                              size={15}
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                            <span>New session</span>
                          </button>

                          <button
                            type="submit"
                            disabled={!canSubmit}
                            className="btn btn-primary btn-cm-sm d-inline-flex align-items-center gap-2 fw-semibold"
                          >
                            {loading ? (
                              <>
                                <span
                                  className="spinner-border spinner-border-sm"
                                  role="status"
                                  aria-hidden="true"
                                />
                                <span>Analyzing...</span>
                              </>
                            ) : (
                              <>
                                <Sparkles
                                  size={15}
                                  strokeWidth={2}
                                  aria-hidden="true"
                                />
                                <span>Analyze again</span>
                              </>
                            )}
                          </button>
                        </div>
                      </form>
                    </section>
                  </div>

                  {/* RIGHT PANEL (~52%): AI Mentor Explanation */}
                  <div className="col-12 col-lg-6 cm-col-mentor">
                    <AnalysisResult
                      key={session.id}
                      session={session}
                      originalQuestion={submittedSnapshot?.question || ''}
                      onContinueAnalysis={(combinedQ) =>
                        submitAnalysis(combinedQ)
                      }
                      continueLoading={loading}
                      onGeneratePractice={handleGeneratePractice}
                      practiceLoading={practiceLoading}
                      practiceError={practiceError}
                      hasPracticeQuestions={practiceQuestions.length === 3}
                      onScrollToPractice={scrollToPractice}
                      onUpdateFeedback={handleFeedback}
                      feedbackLoading={feedbackLoading}
                      feedbackStatus={feedbackStatus}
                      feedbackError={feedbackError}
                      onUpdateDifficulty={handleDifficultyChange}
                      difficultyLoading={difficultyLoading}
                      difficultyStatus={difficultyStatus}
                      difficultyError={difficultyError}
                    />
                  </div>
                </div>

                {/* FULL-WIDTH PRACTICE QUESTIONS BELOW */}
                <PracticeQuestions
                  key={`practice-${session.id}`}
                  questions={practiceQuestions}
                  concept={session.analysis?.concept}
                  difficulty={session.difficulty}
                />
              </>
            )}
          </div>
        </main>
      </div>

      {/* Minimal Footer */}
      <footer className="cm-footer bg-white">
        <div className="container py-4 d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div className="d-inline-flex align-items-center gap-2">
            <span className="cm-brand-badge cm-brand-badge-sm d-inline-flex align-items-center justify-content-center">
              <Code2 size={16} strokeWidth={2.2} aria-hidden="true" />
            </span>
            <span className="fw-bold text-dark">CodeMentor</span>
          </div>
          <span className="cm-footer-team">Team 7</span>
        </div>
      </footer>
    </div>
  );
}

export default EditorPage;
