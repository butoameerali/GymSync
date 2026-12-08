/**
 * Shared role normalization and permission helpers for backend controllers.
 */

export const normalizeRole = (role) =>
  String(role || '').toLowerCase().replace(/[\s_]/g, '');

export const hasAnyRole = (role, allowedRoles = []) => {
  const norm = normalizeRole(role);
  return allowedRoles.some((r) => normalizeRole(r) === norm);
};

export const isAdminRole = (role) =>
  hasAnyRole(role, ['Admin', 'SuperAdmin']);

export const isModeratorOrAdmin = (role) =>
  hasAnyRole(role, ['Admin', 'SuperAdmin', 'ComplaintModerator']);

export const isConsumerRole = (role) => {
  const norm = normalizeRole(role);
  return !norm || norm === 'user' || norm === 'member' || norm === 'guest';
};

export const isStaffRole = (role) => !isConsumerRole(role);

export default {
  normalizeRole,
  hasAnyRole,
  isAdminRole,
  isModeratorOrAdmin,
  isConsumerRole,
  isStaffRole
};
