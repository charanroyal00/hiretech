import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

function FullScreenLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-900 border-t-transparent" />
        <p className="text-xs font-medium text-slate-500">Verifying session...</p>
      </div>
    </div>
  );
}

/**
 * Protects dashboard routes by verifying authentication and role permissions.
 * Redirects unauthenticated visitors to /login and blocks cross-role URL access.
 */
export function ProtectedRoute({ allowedRoles = [] }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <FullScreenLoader />;
  }

  if (!isAuthenticated || !user) {
    const loginPath =
      allowedRoles.length === 1 && allowedRoles[0] === 'admin'
        ? '/admin/login'
        : allowedRoles.length === 1 && allowedRoles[0] === 'student'
          ? '/student/login'
          : '/login';
    return <Navigate to={loginPath} replace state={{ from: location }} />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    const fallbackPath = user.role === 'admin' ? '/admin' : '/student';
    return <Navigate to={fallbackPath} replace />;
  }

  return <Outlet />;
}

/**
 * Redirects already-authenticated users away from /login and /register to their dashboard.
 */
export function GuestOnlyRoute() {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return <FullScreenLoader />;
  }

  if (isAuthenticated && user) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/student'} replace />;
  }

  return <Outlet />;
}

