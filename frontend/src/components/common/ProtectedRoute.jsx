import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth, getRoleRedirectPath } from '../../context/AuthContext';

const normalizeRole = (role = '') => role.toLowerCase().replace(/[_\s]/g, '');

const ProtectedRoute = ({ children, allowedRoles }) => {
  const location = useLocation();
  const { user, loading } = useAuth();
  const token = localStorage.getItem('gymsync_token');
  const userRole = user?.role || localStorage.getItem('gymsync_role') || '';

  if (loading) return null;

  const isGuest = userRole.toLowerCase() === 'guest' && !token;
  const isAuthenticated = Boolean(user || token || isGuest);

  if (!isAuthenticated) {
    // Redirect unauthenticated user to login while preserving deep link
    const redirectPath = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirectPath}`} state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const normalizedUserRole = normalizeRole(userRole);
    const normalizedAllowed = allowedRoles.map(normalizeRole);
    const isGuestAllowed = isGuest && normalizedAllowed.includes('user');
    const isAllowed =
      isGuestAllowed ||
      normalizedAllowed.includes(normalizedUserRole) ||
      (normalizedUserRole === 'superadmin' && normalizedAllowed.includes('admin'));

    if (!isAllowed) {
      // Instantly redirect unauthorized roles away from restricted panels to their own home portal
      return <Navigate to={isGuest ? '/home' : getRoleRedirectPath(userRole)} replace />;
    }
  }

  return children;
};

export default ProtectedRoute;
