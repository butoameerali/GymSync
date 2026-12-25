import mongoose from 'mongoose';
import { createAccountSchema } from './accountSchemaFactory.js';

// Each panel role is stored in its own isolated MongoDB collection.
// Admin and SuperAdmin are strictly isolated from member/staff collections.
export const User = mongoose.models.User || mongoose.model(
  'User',
  createAccountSchema('User', { collection: 'users' })
);

export const GymOwner = mongoose.models.GymOwner || mongoose.model(
  'GymOwner',
  createAccountSchema('GymOwner', { collection: 'gym_owners' })
);

export const GymTrainer = mongoose.models.GymTrainer || mongoose.model(
  'GymTrainer',
  createAccountSchema('GymTrainer', { collection: 'gym_trainers' })
);

export const FitnessInstructor = mongoose.models.FitnessInstructor || mongoose.model(
  'FitnessInstructor',
  createAccountSchema('FitnessInstructor', { collection: 'fitness_instructors' })
);

export const StoreManager = mongoose.models.StoreManager || mongoose.model(
  'StoreManager',
  createAccountSchema('StoreManager', { collection: 'store_managers' })
);

export const ComplaintModerator = mongoose.models.ComplaintModerator || mongoose.model(
  'ComplaintModerator',
  createAccountSchema('ComplaintModerator', { collection: 'complaint_moderators' })
);

export const Admin = mongoose.models.Admin || mongoose.model(
  'Admin',
  createAccountSchema('Admin', { collection: 'admins', isAdminPanel: true })
);

export const SuperAdmin = mongoose.models.SuperAdmin || mongoose.model(
  'SuperAdmin',
  createAccountSchema('SuperAdmin', { collection: 'super_admins', isAdminPanel: true })
);
