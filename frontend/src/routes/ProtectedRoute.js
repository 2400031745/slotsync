import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { getHomePathForRole, useAuth } from '../context/AuthContext';

export function ProtectedRoute({ allowedRoles, children }) {
  const { user, isAuthenticated, initializing, sessionEndReason } = useAuth();
  const location = useLocation();

  if (initializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-snow dark:bg-[#050C1B]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-cobalt-ice border-t-cobalt" />
          <p className="text-sm font-medium text-slate-500">Restoring secure session...</p>
        </div>
      </div>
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
