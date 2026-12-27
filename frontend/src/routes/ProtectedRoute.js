import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { getHomePathForRole, useAuth } from '../context/AuthContext';
import { KLCoinLoader } from '../components/common/KLCoinLoader';

export function ProtectedRoute({ allowedRoles, children }) {
  const { user, isAuthenticated, initializing, sessionEndReason } = useAuth();
  const location = useLocation();

  if (initializing) {
    return (
      <KLCoinLoader
        fullPage
        size="lg"
        label="Opening your KL workspace…"
        sublabel="Checking your active session securely"
      />
    );
  }

  if (!isAuthenticated) {
    const query = sessionEndReason ? `?reason=${encodeURIComponent(sessionEndReason)}` : '';
    return <Navigate to={`/login${query}`} state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  return children;
}
