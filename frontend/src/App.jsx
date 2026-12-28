import { Code2 } from 'lucide-react';

function App() {
  return (
    <main className="min-vh-100 d-flex align-items-center justify-content-center bg-light p-4">
      <div className="card shadow-sm border-0 p-4 text-center" style={{ maxWidth: '520px' }}>
        <div className="d-flex align-items-center justify-content-center gap-2 mb-3 text-primary">
          <Code2 size={28} strokeWidth={2} />
          <h1 className="h4 mb-0 fw-bold">CodeMentor</h1>
        </div>
        <p className="text-secondary mb-2">
          Frontend environment initialized (React + Vite + Bootstrap 5).
        </p>
        <p className="small text-muted mb-0">
          Phase 1 setup confirmation — Team 7
        </p>
      </div>
    </main>
  );
}

export default App;
