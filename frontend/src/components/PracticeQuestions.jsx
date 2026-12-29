import { useState } from 'react';
import { CheckCircle2, Lightbulb, ListChecks } from 'lucide-react';

const DIFFICULTY_LABELS = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

function PracticeQuestions({ questions, concept, difficulty }) {
  // Independent visibility state keyed by question ID (or index fallback)
  const [openHints, setOpenHints] = useState({});
  const [openAnswers, setOpenAnswers] = useState({});

  if (!Array.isArray(questions) || questions.length === 0) {
    return null;
  }

  function toggleHint(key) {
    setOpenHints((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function toggleAnswer(key) {
    setOpenAnswers((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  return (
    <section
      id="practice-section"
      className="cm-practice-section mt-4"
      aria-label="Practice questions"
    >
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <h2 className="cm-practice-heading d-inline-flex align-items-center gap-2 mb-1">
            <ListChecks
              size={22}
              strokeWidth={2}
              className="text-primary"
              aria-hidden="true"
            />
            <span>Practice questions</span>
          </h2>
          <p className="cm-practice-subtext mb-0">
            Try these three exercises to strengthen your understanding
            {concept ? ` of ${concept}` : ''}.
          </p>
        </div>

        {difficulty && (
          <span className={`cm-diff-badge cm-diff-${difficulty}`}>
            {DIFFICULTY_LABELS[difficulty] || difficulty}
          </span>
        )}
      </div>

      <div className="d-flex flex-column gap-3">
        {questions.map((item, idx) => {
          const itemKey = item.id ?? `q-${idx}`;
          const isHintOpen = Boolean(openHints[itemKey]);
          const isAnswerOpen = Boolean(openAnswers[itemKey]);

          return (
            <article key={itemKey} className="cm-practice-card bg-white">
              <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
                <h3 className="cm-practice-card-title mb-0">
                  Question {idx + 1}
                </h3>
                <span
                  className={`cm-diff-badge cm-diff-${
                    item.difficulty || difficulty || 'beginner'
                  }`}
                >
                  {DIFFICULTY_LABELS[item.difficulty] ||
                    DIFFICULTY_LABELS[difficulty] ||
                    'Beginner'}
                </span>
              </div>

              <div className="cm-practice-question-text mb-3">
                {item.question}
              </div>

              <div className="d-flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => toggleHint(itemKey)}
                  aria-expanded={isHintOpen}
                  className="btn btn-outline-primary btn-cm-sm d-inline-flex align-items-center gap-2 fw-semibold"
                >
                  <Lightbulb size={15} strokeWidth={2} aria-hidden="true" />
                  <span>{isHintOpen ? 'Hide hint' : 'Show hint'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleAnswer(itemKey)}
                  aria-expanded={isAnswerOpen}
                  className="btn btn-outline-secondary btn-cm-sm d-inline-flex align-items-center gap-2 fw-semibold"
                >
                  <CheckCircle2 size={15} strokeWidth={2} aria-hidden="true" />
                  <span>
                    {isAnswerOpen ? 'Hide sample answer' : 'Show sample answer'}
                  </span>
                </button>
              </div>

              {isHintOpen && (
                <div className="cm-hint-box mt-3">
                  <div className="cm-section-sublabel mb-1">Hint</div>
                  <p className="mb-0">{item.hint}</p>
                </div>
              )}

              {isAnswerOpen && (
                <div className="mt-3">
                  <div className="cm-section-sublabel mb-1">Sample answer</div>
                  <pre className="cm-dark-code-block cm-mono mb-0">
                    <code>{item.sample_answer}</code>
                  </pre>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default PracticeQuestions;
