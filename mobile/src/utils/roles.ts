export const normalizeRole = (role?: string | null): string =>
  String(role || '').toLowerCase().replace(/[\s_]/g, '');

export const STAFF_ROLES = [
  'admin',
  'superadmin',
  'complaintmoderator',
  'fitnessinstructor',
  'gymowner',
  'gymtrainer',
  'storemanager',
];

export const isStaffRole = (role?: string | null): boolean =>
  STAFF_ROLES.includes(normalizeRole(role));

export const isConsumerRole = (role?: string | null): boolean => {
  const norm = normalizeRole(role);
  return !norm || norm === 'user' || norm === 'member' || norm === 'guest';
};

export const isAdminRole = (role?: string | null): boolean => {
  const norm = normalizeRole(role);
  return norm === 'admin' || norm === 'superadmin';
};

export const isModeratorRole = (role?: string | null): boolean => {
  const norm = normalizeRole(role);
  return norm === 'complaintmoderator' || isAdminRole(role);
};

export const isGymOwnerRole = (role?: string | null): boolean =>
  normalizeRole(role) === 'gymowner';

export const isGymTrainerRole = (role?: string | null): boolean => {
  const norm = normalizeRole(role);
  return norm === 'gymtrainer' || norm === 'gymowner';
};

export const formatRoleLabel = (role?: string | null): string => {
  const norm = normalizeRole(role);
  switch (norm) {
    case 'superadmin':
      return 'Super Admin';
    case 'admin':
      return 'Admin';
    case 'complaintmoderator':
      return 'Moderator';
    case 'fitnessinstructor':
      return 'Fitness Instructor';
    case 'gymowner':
      return 'Gym Owner';
    case 'gymtrainer':
      return 'Gym Trainer';
    case 'storemanager':
      return 'Store Manager';
    case 'guest':
      return 'Guest';
    default:
      return 'Athlete';
  }
};
