import { useEffect } from 'react';
import { History, Plus, Trash2, X } from 'lucide-react';

const LANGUAGE_LABELS = {
  python: 'Python',
  javascript: 'JavaScript',
  java: 'Java',
  auto: 'Auto',
};

const DIFFICULTY_LABELS = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

function formatSessionDate(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );
  const startOfTarget = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  );
  const diffDays = Math.round(
    (startOfToday - startOfTarget) / (1000 * 60 * 60 * 24)
  );

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';

  const options = { month: 'short', day: 'numeric' };
  if (date.getFullYear() !== now.getFullYear()) {
    options.year = 'numeric';
  }
  return date.toLocaleDateString(undefined, options);
}

function HistorySidebar({
  isOpen,
  onClose,
  sessions,
  activeSessionId,
  languageFilter,
  difficultyFilter,
  onLanguageFilterChange,
  onDifficultyFilterChange,
  onClearFilters,
  onSelectSession,
  onNewSession,
  onRetry,
  loading,
  error,
  sessionToDelete,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  deleteLoading,
  deleteError,
}) {
  // Close mobile overlay or delete modal on Escape key
  useEffect(() => {
    if (!isOpen && !sessionToDelete) return undefined;

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        if (sessionToDelete && !deleteLoading) {
          onCancelDelete();
        } else if (isOpen) {
          onClose();
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, sessionToDelete, deleteLoading, onCancelDelete, onClose]);

  const hasActiveFilters = Boolean(languageFilter || difficultyFilter);

  return (
    <>
      {/* Mobile/tablet backdrop when sidebar is open */}
      {isOpen && (
        <div
          className="cm-sidebar-backdrop d-lg-none"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {isOpen && (
        <aside
          className="cm-history-sidebar bg-white d-flex flex-column"
          aria-label="Session history"
        >
          {/* Sidebar Header */}
          <div className="cm-sidebar-header d-flex align-items-center justify-content-between">
            <div className="d-inline-flex align-items-center gap-2">
              <History
                size={18}
                strokeWidth={2}
                className="text-primary"
                aria-hidden="true"
              />
              <h2 className="cm-sidebar-title mb-0">History</h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="btn btn-link text-secondary p-1"
              aria-label="Close history sidebar"
            >
              <X size={18} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>

          <div className="cm-sidebar-controls">
            {/* + New session button */}
            <button
              type="button"
              onClick={onNewSession}
              className="btn btn-primary btn-cm-sm w-100 d-inline-flex align-items-center justify-content-center gap-2 fw-semibold mb-3"
            >
              <Plus size={16} strokeWidth={2.2} aria-hidden="true" />
              <span>New session</span>
            </button>

            {/* Side-by-side Language & Difficulty Filters */}
            <div className="row g-2 mb-2">
              <div className="col-6">
                <label htmlFor="history-lang-filter" className="visually-hidden">
                  Filter by language
                </label>
                <select
                  id="history-lang-filter"
                  className="form-select form-select-sm"
                  value={languageFilter}
                  onChange={(e) => onLanguageFilterChange(e.target.value)}
                >
                  <option value="">All languages</option>
                  <option value="python">Python</option>
                  <option value="javascript">JavaScript</option>
                  <option value="java">Java</option>
                </select>
              </div>

              <div className="col-6">
                <label htmlFor="history-diff-filter" className="visually-hidden">
                  Filter by difficulty
                </label>
                <select
                  id="history-diff-filter"
                  className="form-select form-select-sm"
                  value={difficultyFilter}
                  onChange={(e) => onDifficultyFilterChange(e.target.value)}
                >
                  <option value="">All levels</option>
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>
            </div>

            <div className="d-flex align-items-center justify-content-between pt-2">
              <span className="cm-sidebar-sublabel">Saved sessions</span>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={onClearFilters}
                  className="btn btn-link btn-sm p-0 text-decoration-none fw-semibold"
                >
                  Clear filters
                </button>
              ) : (
                <span className="cm-sidebar-muted">Newest first</span>
              )}
            </div>
          </div>

          {/* Scrollable Session List */}
          <div className="cm-sidebar-list flex-grow-1">
            {loading ? (
              <div className="text-center py-5 px-3 text-secondary">
                <div
                  className="spinner-border spinner-border-sm text-primary mb-2"
                  role="status"
                  aria-hidden="true"
                />
                <p className="small mb-0">Loading your sessions...</p>
              </div>
            ) : error ? (
              <div className="p-3">
                <div className="alert alert-danger small mb-2" role="alert">
                  {error}
                </div>
                <button
                  type="button"
                  onClick={onRetry}
                  className="btn btn-outline-primary btn-sm w-100"
                >
                  Retry
                </button>
              </div>
            ) : sessions.length === 0 ? (
              hasActiveFilters ? (
                <div className="text-center py-5 px-3">
                  <p className="small text-secondary mb-3">
                    No sessions match your filters.
                  </p>
                  <button
                    type="button"
                    onClick={onClearFilters}
                    className="btn btn-outline-primary btn-sm"
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                <div className="text-center py-5 px-3">
                  <div className="cm-empty-icon mb-2">
                    <History size={28} strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <h3 className="h6 fw-bold mb-1">No sessions yet</h3>
                  <p className="small text-secondary mb-3">
                    Analyze your first submission to start building your
                    learning history.
                  </p>
                  <button
                    type="button"
                    onClick={onNewSession}
                    className="btn btn-primary btn-sm"
                  >
                    New session
                  </button>
                </div>
              )
            ) : (
              <div className="d-flex flex-column gap-2">
                {sessions.map((item) => {
                  const isSelected = Number(activeSessionId) === Number(item.id);
                  const langLabel =
                    LANGUAGE_LABELS[item.language] || item.language;
                  const diffLabel =
                    DIFFICULTY_LABELS[item.difficulty] || item.difficulty;
                  const dateLabel = formatSessionDate(item.created_at);

                  return (
                    <div
                      key={item.id}
                      className={`cm-history-item d-flex align-items-start justify-content-between gap-2 ${
                        isSelected ? 'cm-history-item-active' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectSession(item.id)}
                        className="cm-history-select-btn text-start flex-grow-1"
                        aria-current={isSelected ? 'true' : undefined}
                      >
                        <div className="cm-history-item-title">{item.title}</div>
                        <div className="cm-history-item-meta">
                          {langLabel} &middot; {diffLabel}
                          {dateLabel ? ` · ${dateLabel}` : ''}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRequestDelete(item);
                        }}
                        className="btn btn-link cm-history-delete-btn p-1 flex-shrink-0"
                        aria-label={`Delete session ${item.title}`}
                        title="Delete session"
                      >
                        <Trash2 size={15} strokeWidth={2} aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      )}

      {/* Delete Confirmation Modal */}
      {sessionToDelete && (
        <div
          className="cm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
          onClick={() => {
            if (!deleteLoading) onCancelDelete();
          }}
        >
          <div
            className="cm-modal-card bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="delete-modal-title" className="h5 fw-bold mb-2">
              Delete session?
            </h2>
            <p className="text-secondary small mb-2">
              This will permanently delete this session and its practice
              questions. This action cannot be undone.
            </p>
            <p className="small fw-semibold text-dark bg-light border rounded px-3 py-2 mb-3">
              {sessionToDelete.title}
            </p>

            {deleteError && (
              <div className="alert alert-danger small py-2 mb-3" role="alert">
                {deleteError}
              </div>
            )}

            <div className="d-flex justify-content-end gap-2">
              <button
                type="button"
                onClick={onCancelDelete}
                disabled={deleteLoading}
                className="btn btn-outline-secondary btn-cm-sm fw-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onConfirmDelete}
                disabled={deleteLoading}
                className="btn btn-danger btn-cm-sm fw-semibold d-inline-flex align-items-center gap-2"
              >
                {deleteLoading && (
                  <span
                    className="spinner-border spinner-border-sm"
                    role="status"
                    aria-hidden="true"
                  />
                )}
                <span>Delete session</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default HistorySidebar;
