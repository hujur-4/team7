import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  Code2,
  FileCheck2,
  History,
  Lightbulb,
  ListChecks,
  Search,
  Sparkles,
} from 'lucide-react';

// Six core learning features rendered via map()
const FEATURES = [
  {
    id: 'understand-errors',
    icon: Search,
    title: 'Understand Errors',
    description: 'See what went wrong and why.',
  },
  {
    id: 'smart-hints',
    icon: Lightbulb,
    title: 'Smart Hints',
    description: 'Get a clue before seeing the answer.',
  },
  {
    id: 'code-corrections',
    icon: FileCheck2,
    title: 'Code Corrections',
    description: "Reveal a suggested fix when you're ready.",
  },
  {
    id: 'practice-questions',
    icon: ListChecks,
    title: 'Practice Questions',
    description: 'Try three exercises on the same topic.',
  },
  {
    id: 'concept-learning',
    icon: BookOpen,
    title: 'Concept Learning',
    description: 'Learn through simple examples.',
  },
  {
    id: 'learning-history',
    icon: History,
    title: 'Learning History',
    description: 'Revisit past questions and explanations.',
  },
];

function scrollToSection(sectionId) {
  const target = document.getElementById(sectionId);
  if (target) {
    target.scrollIntoView({ behavior: 'smooth' });
  }
}

function LandingPage() {
  return (
    <div id="top" className="cm-landing">
      {/* Section 1: Navigation Bar */}
      <header className="cm-navbar sticky-top bg-white">
        <nav
          className="container py-3 d-flex align-items-center justify-content-between gap-3"
          aria-label="Primary navigation"
        >
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="d-inline-flex align-items-center gap-2 text-decoration-none"
          >
            <span className="cm-brand-badge d-inline-flex align-items-center justify-content-center">
              <Code2 size={20} strokeWidth={2.2} aria-hidden="true" />
            </span>
            <span className="cm-brand-name">CodeMentor</span>
          </a>

          <div className="d-flex align-items-center gap-3 gap-md-4">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="cm-nav-link cm-nav-link-active d-none d-sm-inline-block"
            >
              Home
            </a>
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="btn btn-link cm-nav-link p-0 text-decoration-none d-none d-sm-inline-block"
            >
              Features
            </button>
            <Link
              to="/editor"
              className="btn btn-primary btn-cm-sm d-inline-flex align-items-center gap-2 fw-semibold"
            >
              <span>Open Editor</span>
              <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
        </nav>
      </header>

      <main>
        {/* Section 2: Hero Section */}
        <section className="cm-hero bg-white">
          <div className="container">
            <div className="row align-items-center gy-5 gx-lg-5">
              {/* Left Column: Headline, Description, CTAs, Languages */}
              <div className="col-12 col-lg-6">
                <h1 className="cm-hero-title mb-4">
                  <span className="d-block">Don&apos;t just fix your code.</span>
                  <span className="d-block text-primary">Understand it.</span>
                </h1>

                <p className="cm-hero-subtitle mb-4">
                  Paste code, share an error, or ask a question. Get clear
                  explanations, helpful hints, and practice exercises.
                </p>

                <div className="d-flex flex-wrap align-items-center gap-3 mb-5">
                  <Link
                    to="/editor"
                    className="btn btn-primary btn-cm-md d-inline-flex align-items-center gap-2 fw-semibold"
                  >
                    <span>Start Learning</span>
                    <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
                  </Link>

                  <button
                    type="button"
                    onClick={() => scrollToSection('features')}
                    className="btn btn-link cm-explore-btn d-inline-flex align-items-center gap-2 text-decoration-none fw-semibold"
                  >
                    <span>Explore Features</span>
                    <ArrowDown size={17} strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>

                {/* Supported Languages */}
                <div
                  className="cm-languages d-flex flex-wrap align-items-center gap-3 gap-md-4"
                  aria-label="Supported programming languages"
                >
                  <div className="cm-lang-item d-inline-flex align-items-center gap-2">
                    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#3776AB"
                        d="M11.9 2C7.4 2 7.7 3.9 7.7 3.9v2h4.3v.6H6.1S3 6.2 3 10.6c0 4.4 2.7 4.2 2.7 4.2h1.6v-2s-.1-2.7 2.6-2.7h4.5s2.5 0 2.5-2.4V4.5S17.3 2 11.9 2zm-2.4 1.5c.4 0 .8.4.8.8s-.4.8-.8.8-.8-.4-.8-.8.3-.8.8-.8z"
                      />
                      <path
                        fill="#FFD43B"
                        d="M12.1 22c4.5 0 4.2-1.9 4.2-1.9v-2H12v-.6h5.9s3.1.3 3.1-4.1c0-4.4-2.7-4.2-2.7-4.2h-1.6v2s.1 2.7-2.6 2.7H9.6s-2.5 0-2.5 2.4v3.2S6.7 22 12.1 22zm2.4-1.5c-.4 0-.8-.4-.8-.8s.4-.8.8-.8.8.4.8.8-.3.8-.8.8z"
                      />
                    </svg>
                    <span>Python</span>
                  </div>

                  <span className="cm-lang-divider d-none d-sm-inline-block" aria-hidden="true" />

                  <div className="cm-lang-item d-inline-flex align-items-center gap-2">
                    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#E76F00"
                        d="M9.5 17.5c-2.6.7 1.6 2.2 4.9 1.6 1-.2 1.7-.6 1.7-.6s-.6.5-1.5.7c-2.8.8-6.8-.3-5.1-1.7zm-.8-2.4c-2.9.8 1.8 2.4 5.8 1.6.9-.2 1.4-.5 1.4-.5s-.6.3-1.4.5c-3.1.7-7.1-.3-5.8-1.6z"
                      />
                      <path
                        fill="#5382A1"
                        d="M13.3 11.4c1.3 1.5-.3 2.8-.3 2.8s3.3-1.7 1.8-3.8c-1.4-1.9-2.4-2.9 3.3-6.2 0 0-9 2.3-4.8 7.2zM18.4 19.6s.8.7-.9 1.2c-3.2 1-13.2 1.3-16 .1-1-.4.9-1 1.5-1.1.6-.1 1-.1 1-.1-1.1-.8-7.4 1.6-3.2 2.3 11.5 1.8 21-.8 17.6-2.4z"
                      />
                    </svg>
                    <span>Java</span>
                  </div>

                  <span className="cm-lang-divider d-none d-sm-inline-block" aria-hidden="true" />

                  <div className="cm-lang-item d-inline-flex align-items-center gap-2">
                    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                      <rect x="2" y="2" width="20" height="20" rx="3" fill="#F7DF1E" />
                      <path
                        fill="#1E1E24"
                        d="M10.7 16.5c0 1.4-.8 2.1-2.1 2.1-1.1 0-1.8-.6-2.1-1.3l1.2-.7c.2.4.4.7.9.7.4 0 .7-.2.7-.9v-4.6h1.4v4.7zm4.7 2.1c-1.4 0-2.3-.7-2.8-1.6l1.2-.7c.3.5.7.9 1.5.9.6 0 1.1-.3 1.1-.8 0-.5-.4-.7-1.2-1.1l-.4-.2c-1.2-.5-2-1.2-2-2.5 0-1.2.9-2.2 2.4-2.2 1.1 0 1.8.4 2.4 1.3l-1.2.8c-.3-.5-.6-.7-1.1-.7-.5 0-.8.3-.8.7 0 .5.3.7 1.1 1l.4.2c1.4.6 2.2 1.2 2.2 2.6 0 1.5-1.1 2.3-2.8 2.3z"
                      />
                    </svg>
                    <span>JavaScript</span>
                  </div>
                </div>
              </div>

              {/* Right Column: Static Educational Code Illustration */}
              <div className="col-12 col-lg-6">
                <div className="cm-illustration-wrap">
                  <div className="cm-dots-bg" aria-hidden="true" />

                  <div
                    className="cm-mock-editor"
                    role="img"
                    aria-label="Static example showing Python code nums = [1, 2, 3] and print(nums[3]) with an AI Mentor explanation for Line 2"
                  >
                    <div className="cm-mock-editor-bar d-flex align-items-center justify-content-between">
                      <div className="d-flex align-items-center gap-2">
                        <span className="cm-win-dot cm-win-dot-red" />
                        <span className="cm-win-dot cm-win-dot-yellow" />
                        <span className="cm-win-dot cm-win-dot-green" />
                      </div>
                      <span className="cm-mock-filename cm-mono">example.py</span>
                      <span style={{ width: '36px' }} aria-hidden="true" />
                    </div>

                    <div className="cm-mock-code-body cm-mono">
                      <div className="cm-code-line">
                        <span className="cm-line-num">1</span>
                        <span className="cm-line-text">
                          <span className="cm-tok-var">nums</span>{' '}
                          <span className="cm-tok-op">=</span>{' '}
                          <span className="cm-tok-bracket">[</span>
                          <span className="cm-tok-num">1</span>,{' '}
                          <span className="cm-tok-num">2</span>,{' '}
                          <span className="cm-tok-num">3</span>
                          <span className="cm-tok-bracket">]</span>
                        </span>
                      </div>

                      <div className="cm-code-line cm-code-line-error">
                        <span className="cm-line-num">2</span>
                        <span className="cm-line-text">
                          <span className="cm-tok-fn">print</span>
                          <span className="cm-tok-bracket">(</span>
                          <span className="cm-tok-var">nums</span>
                          <span className="cm-tok-bracket">[</span>
                          <span className="cm-tok-num">3</span>
                          <span className="cm-tok-bracket">]</span>
                          <span className="cm-tok-bracket">)</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Floating AI Mentor Explanation Card */}
                  <div className="cm-mock-ai-card">
                    <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
                      <div className="d-inline-flex align-items-center gap-2">
                        <span className="cm-ai-icon-pill d-inline-flex align-items-center justify-content-center">
                          <Sparkles size={15} strokeWidth={2} aria-hidden="true" />
                        </span>
                        <strong className="cm-ai-card-title">AI Mentor</strong>
                      </div>
                      <span className="cm-line-badge">Line 2</span>
                    </div>
                    <p className="cm-ai-card-text mb-0">
                      This list has 3 items. Python counts from 0, so the last
                      index is 2.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Features */}
        <section id="features" className="cm-features">
          <div className="container">
            <h2 className="text-center mb-5">How CodeMentor helps you learn</h2>

            <div className="row g-4">
              {FEATURES.map((feature) => {
                const IconComponent = feature.icon;
                return (
                  <div key={feature.id} className="col-12 col-md-6 col-lg-4">
                    <div className="cm-feature-card h-100 d-flex align-items-start gap-3">
                      <div className="cm-feature-icon flex-shrink-0">
                        <IconComponent size={22} strokeWidth={2} aria-hidden="true" />
                      </div>
                      <div>
                        <h3 className="cm-feature-title mb-1">{feature.title}</h3>
                        <p className="cm-feature-desc mb-0">{feature.description}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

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

export default LandingPage;
