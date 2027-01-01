import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { isBioComplete } from '../services/user/bioValidator.js';

export const ALL_PANEL_ROLES = [
  'SuperAdmin',
  'Admin',
  'GymOwner',
  'User',
  'StoreManager',
  'ComplaintModerator',
  'FitnessInstructor',
  'GymTrainer',
];

/**
 * Creates an isolated Mongoose schema for a specific panel role collection.
 * Email and username uniqueness are enforced per collection, allowing the same
 * email to hold separate accounts across different panels (e.g. User + GymOwner)
 * while strictly preventing duplicate accounts within the same panel.
 */
export function createAccountSchema(defaultRole = 'User', options = {}) {
  const isAdminPanel = Boolean(options.isAdminPanel);

  const schema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    role: {
      type: String,
      enum: ALL_PANEL_ROLES,
      default: defaultRole,
    },
    adminTier: {
      type: String,
      enum: ['Senior', 'Junior', 'None'],
      default: isAdminPanel ? 'Senior' : 'None',
    },
    isBanned: { type: Boolean, default: false },
    bannedUntil: { type: Date, default: null },
    banReason: { type: String, default: '' },
    accountStatus: {
      type: String,
      enum: ['Active', 'Deactivated', 'Deleted', 'Banned'],
      default: 'Active',
    },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
    deletionScheduledPermanentAt: { type: Date, default: null },
    deletedBy: { type: String, default: null },
    isDeactivated: { type: Boolean, default: false },
    deactivatedAt: { type: Date, default: null },
    isSubscribed: { type: Boolean, default: false },
    subscriptionPlan: { type: String, default: 'Free' },
    subscribedGymName: { type: String, default: null },
    gymMembershipType: { type: String, enum: ['Monthly', 'Yearly', 'Hourly'], default: null },
    gymJoiningDate: { type: Date, default: null },
    gymMembershipExpiresAt: { type: Date, default: null },
    gymAutoRenew: { type: Boolean, default: false },
    assignedGymName: { type: String, default: null },
    futureSubscribedGymName: { type: String, default: null },
    futureSubscriptionDate: { type: Date, default: null },
    profilePic: { type: String, default: '' },
    phone: { type: String, default: '' },
    bio: { type: String, default: '' },
    fitnessGoal: { type: String, default: '' },
    city: { type: String, default: '' },
    country: { type: String, default: '' },
    location: { type: String, default: '' },
    recoveryEmail: { type: String, default: '' },
    isEmailVerified: { type: Boolean, default: false },
    isGoogleApproved: { type: Boolean, default: false },
    hasPassword: { type: Boolean, default: true },
    otpCode: { type: String, default: null },
    otpExpiresAt: { type: Date, default: null },
    otpVerified: { type: Boolean, default: false },
    otpAttempts: { type: Number, default: 0 },
    lastOtpSentAt: { type: Date, default: null },
    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date, default: null },
    resetPasswordToken: { type: String, default: null },
    resetPasswordExpires: { type: Date, default: null },
    twoFactorEnabled: { type: Boolean, default: false },
    twoFactorRequired: { type: Boolean, default: false },
    twoFactorMode: {
      type: String,
      enum: ['trusted_device', 'every_login'],
      default: 'trusted_device',
    },
    trustedDevices: [{
      deviceTokenHash: { type: String, required: true },
      label: { type: String, default: 'Trusted Browser' },
      userAgent: { type: String, default: '' },
      ipAddress: { type: String, default: '' },
      trustedAt: { type: Date, default: Date.now },
      expiresAt: { type: Date, default: null },
    }],
    otpPurpose: {
      type: String,
      enum: ['signup', 'login_2fa', 'reset_password', 'new_device', null],
      default: null,
    },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', default: null },
    assignedBranch: { type: mongoose.Schema.Types.ObjectId, ref: 'Gym', default: null },
    invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    invitationStatus: { type: String, enum: ['Pending', 'Accepted', 'Revoked'], default: 'Accepted' },

    // Friend & Follow System
    friends: [{ type: String }],
    sentRequests: [{ type: String }],
    receivedRequests: [{ type: String }],
    followers: [{ type: String }],
    following: [{ type: String }],

    // Bio & Onboarding System
    bioData: {
      mainGoalArea: { type: String, default: '' },
      goals: [{ type: String }],
      planDuration: { type: String, default: '1 Month' },
      trainingDaysPerWeek: { type: Number, default: 3 },
      equipmentAccess: { type: String, default: 'Full Gym' },
      homeEquipmentAccess: { type: String, default: '' },
      gymTrainerOptIn: { type: Boolean, default: false },
      pushupBaseline: { type: Number, default: 10 },
      gender: { type: String, default: null },
      dob: { type: String, default: null },
      units: { type: String, enum: ['metric', 'imperial'], default: 'metric' },
      height: { type: Number, default: null },
      weight: { type: Number, default: null },
      targetMuscles: [{ type: String }],
      sport: { type: String, default: '' },
      fitnessLevel: { type: String, default: 'Beginner' },
      sessionDurationMins: { type: Number, default: 45 },
      foodPreferences: { type: String, default: '' },
      bioUnverified: { type: Boolean, default: false },
    },
    measurementHistory: [{
      date: { type: Date, default: Date.now },
      weight: { type: Number, default: null },
      height: { type: Number, default: null },
      waist: { type: Number, default: null },
      chest: { type: Number, default: null },
      hips: { type: Number, default: null },
      arms: { type: Number, default: null },
      previousWeight: { type: Number, default: null },
      changeDeltaKg: { type: Number, default: 0 },
      source: {
        type: String,
        enum: ['manual_update', 'program_completion_review', 'onboarding'],
        default: 'manual_update',
      },
      programTitle: { type: String, default: '' },
      notes: { type: String, default: '' },
    }],
    isOnboardingCompleted: { type: Boolean, default: false },
    disclaimerAcceptedAt: { type: Date, default: null },
    disclaimerVersion: { type: String, default: null },
    notificationPreferences: {
      muted: { type: Boolean, default: false },
      quietHoursStart: { type: String, default: '22:00' },
      quietHoursEnd: { type: String, default: '07:00' },
      workoutReminderTime: { type: String, default: '09:00' },
      workoutRemindersEnabled: { type: Boolean, default: true },
      mealRemindersEnabled: { type: Boolean, default: true },
      progressRemindersEnabled: { type: Boolean, default: true },
    },
    privacySettings: {
      isProfilePublic: { type: Boolean, default: true },
      showActivityHistory: { type: Boolean, default: true },
      showStats: { type: Boolean, default: true },
      showHealthBio: { type: Boolean, default: false },
      showGymMembership: { type: Boolean, default: true },
      showPrograms: { type: Boolean, default: true },
    },
    cardSettings: {
      color: { type: String, default: 'gold' },
      design: { type: String, default: 'metallic' },
      motto: { type: String, default: 'TRAIN HARD. GROW STRONGER.' },
      showPowerRank: { type: Boolean, default: true },
      showStreak: { type: Boolean, default: true },
      showWorkouts: { type: Boolean, default: true },
      showXp: { type: Boolean, default: true },
      showPhysicalSpecs: { type: Boolean, default: true },
      showSocialCounts: { type: Boolean, default: true },
      showMotto: { type: Boolean, default: true },
      showPhotoRankBadge: { type: Boolean, default: true },
    },
  }, {
    timestamps: true,
    collection: options.collection,
  });

  schema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

  schema.methods.isBioComplete = function () {
    return isBioComplete(this);
  };

  schema.methods.matchPassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
  };

  schema.pre('save', async function () {
    if (!this.isModified('password')) {
      return;
    }
    // Skip if already a bcrypt hash (e.g. transferred from PendingSignup or migrated)
    if (typeof this.password === 'string' && /^\$2[aby]\$\d{2}\$/.test(this.password)) {
      return;
    }
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
  });

  return schema;
}
