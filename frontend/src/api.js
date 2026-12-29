import axios from 'axios';

// Read backend API URL from .env (with safe local fallback).
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/';

// Shared Axios instance configured for Django REST Framework.
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 35000, // Slightly above backend 30s AI timeout
  headers: {
    'Content-Type': 'application/json',
  },
});

// Convert Axios/HTTP failures into beginner-friendly messages without exposing internals.
export function getFriendlyApiError(err, fallbackMessage) {
  if (!err || !err.response) {
    return 'Unable to connect to the server. Please check your connection and try again.';
  }
  const { status, data } = err.response;
  if (status === 400) {
    return (
      (data && data.error) ||
      'Please check your input and try again.'
    );
  }
  if (status === 404) {
    return 'This learning session could not be found.';
  }
  if (status === 429) {
    return 'The AI request limit has been reached. Please try again later.';
  }
  if (status === 502) {
    return (
      fallbackMessage ||
      "We couldn't complete this AI request right now. Please try again later."
    );
  }
  return (
    fallbackMessage ||
    'Something went wrong while communicating with the server. Please try again.'
  );
}

// 1. Analyze code, error message, and/or question (POST /api/sessions/)
export async function analyzeCode(data) {
  const response = await api.post('sessions/', data);
  return response.data;
}

// 2. Load session history with optional language/difficulty filters (GET /api/sessions/)
export async function getHistory(filters = {}) {
  const params = {};
  if (filters.language) params.language = filters.language;
  if (filters.difficulty) params.difficulty = filters.difficulty;

  const response = await api.get('sessions/', { params });
  return response.data;
}

// 3. Reopen one saved session and its practice questions (GET /api/sessions/{id}/)
export async function getSession(id) {
  const response = await api.get(`sessions/${id}/`);
  return response.data;
}

// 4. Save helpful feedback or update difficulty (PATCH /api/sessions/{id}/)
export async function updateSession(id, data) {
  const response = await api.patch(`sessions/${id}/`, data);
  return response.data;
}

// 5. Delete a saved session (DELETE /api/sessions/{id}/)
export async function deleteSession(id) {
  await api.delete(`sessions/${id}/`);
}

// 6. Generate (or reuse) 3 practice questions for a session (POST /api/sessions/{id}/practice/)
export async function generatePractice(id) {
  const response = await api.post(`sessions/${id}/practice/`);
  return response.data;
}

export default api;
