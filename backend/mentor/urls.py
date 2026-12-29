"""URL routing for CodeMentor API endpoints."""

from django.urls import path

from mentor.views import (
    SessionDetailView,
    SessionListCreateView,
    SessionPracticeView,
)

urlpatterns = [
    path('sessions/', SessionListCreateView.as_view(), name='session-list-create'),
    path('sessions/<int:session_id>/', SessionDetailView.as_view(), name='session-detail'),
    path(
        'sessions/<int:session_id>/practice/',
        SessionPracticeView.as_view(),
        name='session-practice',
    ),
]
