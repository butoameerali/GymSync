/**
 * Shared role normalization and auth header helpers for frontend portals.
 */

export const normalizeRole = (role) =>
  String(role || '').toLowerCase().replace(/[\s_]/g, '');

export const getAuthHeaders = (includeJson = true) => {
  const token = localStorage.getItem('gymsync_token') || '';
  return {
    ...(includeJson ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
};

export const STAFF_ROLES = [
  'admin',
  'superadmin',
  'complaintmoderator',
  'fitnessinstructor',
  'gymowner',
  'gymtrainer',
  'storemanager'
];

export const isStaffRole = (role) => STAFF_ROLES.includes(normalizeRole(role));

export const isConsumerRole = (role) => {
  const norm = normalizeRole(role);
  return !norm || norm === 'user' || norm === 'member' || norm === 'guest';
};
