import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import LandingPage from './pages/LandingPage.jsx';
import EditorPage from './pages/EditorPage.jsx';

function NotFoundFallback() {
  return (
    <main className="min-vh-100 d-flex align-items-center justify-content-center p-4">
      <div className="text-center">
        <h1 className="h3 mb-2">Page not found</h1>
        <p className="text-secondary mb-3">
          The page you requested does not exist.
        </p>
        <Link to="/" className="btn btn-primary btn-cm-sm">
          Go Home
        </Link>
      </div>
    </main>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/editor" element={<EditorPage />} />
        <Route path="/editor/:id" element={<EditorPage />} />
        <Route path="*" element={<NotFoundFallback />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
