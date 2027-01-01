import User from '../models/User.js';
import PendingSignup from '../models/PendingSignup.js';
import Notification from '../models/Notification.js';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { protect } from '../middleware/authMiddleware.js';
import nodemailer from 'nodemailer';
import crypto from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { createSession, getUserSessions, revokeSessionById, revokeAllOtherSessions, revokeAllUserSessions } from '../utils/sessionManager.js';
import { generateSecureOtp, hashToken } from '../utils/cryptoUtils.js';
import {
  normalizeRole,
  getModelByRole,
  findAccountById,
  findAccountByEmailAndRole,
  findAccountsByEmail,
  NON_ADMIN_ROLES,
  ADMIN_ROLES,
  OPS_PORTAL_ROLES,
} from '../utils/accountResolver.js';

// Lazy Google OAuth client — instantiated only on first use, not at server startup
// This prevents the google-auth-library from making network calls during MongoDB init
let _googleClient = null;
const getGoogleClient = () => {
  if (!_googleClient) _googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
  return _googleClient;
};

// Email transporter
const createTransporter = () => nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// Generate JWT (includes role for O(1) isolated collection lookup)
const generateToken = (id, expiresIn = '30d', role = null) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('CRITICAL: JWT_SECRET environment variable is missing.');
  }
  const payload = role ? { id, role } : { id };
  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn,
  });
};


import connectDB from '../config/db.js';

const checkDBConnection = async () => {
  if (mongoose.connection.readyState !== 1) {
    await connectDB();
  }
};

// @desc    Register new user
// @route   POST /api/auth/register
// @access  Public
export const registerUser = async (req, res) => {
  const { name, email, password, role } = req.body;

  try {
    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters long' });
    }
    await checkDBConnection();
    const normalizedEmail = email.trim().toLowerCase();
    const trimmedName = name.trim();

    const ALLOWED_SELF_ROLES = ['User', 'GymOwner'];
    const PRIVILEGED_ROLES = ['Admin', 'SuperAdmin', 'ComplaintModerator', 'FitnessInstructor', 'GymTrainer', 'StoreManager'];

    let rawRole = (role || 'User').toString().trim();
    if (PRIVILEGED_ROLES.map(r => r.toLowerCase()).includes(rawRole.toLowerCase())) {
      return res.status(403).json({ message: 'Privileged staff and administrative roles cannot be self-registered.' });
    }

    const normalizedInputRole = normalizeRole(rawRole);
    const targetRole = ALLOWED_SELF_ROLES.includes(normalizedInputRole) ? normalizedInputRole : 'User';
    const TargetModel = getModelByRole(targetRole);

    // Uniqueness is enforced per panel collection (same email cannot register twice in the same panel,
    // but the same email can hold separate accounts in different panels e.g. User + GymOwner).
    const userExists = await TargetModel.findOne({ email: normalizedEmail });
    if (userExists) {
      return res.status(400).json({ message: `An account with this email already exists for ${targetRole}.` });
    }

    const RESERVED_NAMES = ['ai trainer', 'gym support'];
    if (RESERVED_NAMES.includes(trimmedName.toLowerCase())) {
      return res.status(400).json({ message: 'This name is reserved. Please choose a different name.' });
    }

    const nameExists = await TargetModel.findOne({ name: trimmedName })
      .collation({ locale: 'en', strength: 2 });
    if (nameExists) {
      return res.status(400).json({ message: 'Username is already taken in this panel. Please choose a different name.' });
    }

    const otp = generateSecureOtp(6);
    const hashedOtp = hashToken(otp);
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Account is NOT created in the panel collection until email OTP verification succeeds.
    await PendingSignup.findOneAndUpdate(
      { email: normalizedEmail, role: targetRole },
      {
        $set: {
          name: trimmedName,
          email: normalizedEmail,
          passwordHash,
          role: targetRole,
          otpCode: hashedOtp,
          otpExpiresAt: new Date(Date.now() + 5 * 60 * 1000),
          otpAttempts: 0,
          lastOtpSentAt: new Date(),
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        }
      },
      { upsert: true, new: true }
    );

    // Send Signup Email Verification OTP
    try {
      const transporter = createTransporter();
      await transporter.sendMail({
        from: `"GymSync" <${process.env.EMAIL_USER}>`,
        to: normalizedEmail,
        subject: 'GymSync — Email Verification Code',
        html: `
          <div style="font-family:Arial,sans-serif;max-width:500px;margin:0 auto;background:#0f172a;color:#f8fafc;padding:40px;border-radius:16px;border:1px solid #1e293b;">
            <h2 style="color:#3b82f6;margin-bottom:8px;">Welcome to GymSync!</h2>
            <p style="color:#94a3b8;margin-bottom:24px;">Please enter the verification code below to verify your email and create your ${targetRole} account.</p>
            <div style="background:#1e293b;padding:24px;border-radius:12px;text-align:center;margin-bottom:24px;">
              <span style="font-size:2.5rem;font-weight:bold;color:#10b981;letter-spacing:8px;">${otp}</span>
            </div>
            <p style="color:#94a3b8;font-size:0.85rem;">This code expires in <strong style="color:#f59e0b;">5 minutes</strong>. Do not share it with anyone.</p>
          </div>
        `
      });
    } catch (e) {
      console.warn('Signup verification email delivery note:', e.message);
    }

    return res.status(200).json({
      code: 'PENDING_SIGNUP_OTP',
      email: normalizedEmail,
      role: targetRole,
      isEmailVerified: false,
      requiresEmailVerification: true,
      message: 'Please enter the 6-digit code sent to your email to verify and create your account.',
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'An internal error occurred during registration. Please try again later.' });
  }
};

// @desc    Auth user & get token
// @route   POST /api/auth/login
// @access  Public
export const loginUser = async (req, res) => {
  const { email, password, role, portal } = req.body;

  try {
    if (!email?.trim() || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }
    await checkDBConnection();
    const normalizedEmail = email.trim().toLowerCase();

    let user = null;
    const requestedRole = role ? normalizeRole(role) : null;

    if (requestedRole) {
      user = await findAccountByEmailAndRole(normalizedEmail, requestedRole);
    } else if (portal === 'admin') {
      const matches = await findAccountsByEmail(normalizedEmail, {
        includeAdmin: true,
        roles: OPS_PORTAL_ROLES,
      });
      if (matches.length === 1) {
        user = matches[0];
      } else if (matches.length > 1) {
        // Check password across matching accounts
        const validMatches = [];
        for (const candidate of matches) {
          if (await candidate.matchPassword(password)) {
            validMatches.push(candidate);
          }
        }
        if (validMatches.length === 1) {
          user = validMatches[0];
        } else if (validMatches.length > 1) {
          return res.status(200).json({
            code: 'ROLE_SELECTION_REQUIRED',
            requiresRoleSelection: true,
            availableRoles: validMatches.map((m) => m.role),
            message: 'Multiple operational accounts found for this email. Please select a panel role.',
          });
        } else {
          return res.status(401).json({ message: 'Invalid email or password' });
        }
      }
    } else {
      let matches = await findAccountsByEmail(normalizedEmail, {
        includeAdmin: false,
        roles: NON_ADMIN_ROLES,
      });
      if (matches.length === 0) {
        // Fallback to admin collections only if no non-admin account exists for this email
        matches = await findAccountsByEmail(normalizedEmail, {
          includeAdmin: true,
          roles: ADMIN_ROLES,
        });
      }
      if (matches.length === 1) {
        user = matches[0];
      } else if (matches.length > 1) {
        const validMatches = [];
        for (const candidate of matches) {
          if (await candidate.matchPassword(password)) {
            validMatches.push(candidate);
          }
        }
        if (validMatches.length === 1) {
          user = validMatches[0];
        } else if (validMatches.length > 1) {
          return res.status(200).json({
            code: 'ROLE_SELECTION_REQUIRED',
            requiresRoleSelection: true,
            availableRoles: validMatches.map((m) => m.role),
            message: 'Multiple panel accounts found for this email. Please choose which panel to log into.',
          });
        } else {
          return res.status(401).json({ message: 'Invalid email or password' });
        }
      }
    }

    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // Check if account is suspended / banned (with automatic timed ban expiration)
    if (user.isBanned) {
      if (user.bannedUntil && new Date(user.bannedUntil).getTime() <= Date.now()) {
        // Ban expired! Automatically lift the ban
        user.isBanned = false;
        user.bannedUntil = null;
        user.banReason = '';
        user.accountStatus = user.isDeleted ? 'Deleted' : (user.isDeactivated ? 'Deactivated' : 'Active');
        await user.save();
      } else {
        const expiryStr = user.bannedUntil
          ? `until ${new Date(user.bannedUntil).toLocaleDateString()} ${new Date(user.bannedUntil).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
          : 'permanently';
        const reasonStr = user.banReason ? ` Reason: ${user.banReason}` : '';
        return res.status(403).json({
          message: `Your account has been suspended ${expiryStr}.${reasonStr}`
        });
      }
    }

    // Check if account is currently locked due to previous failed attempts
    if (user.lockUntil && new Date(user.lockUntil).getTime() > Date.now()) {
      const remainingMs = new Date(user.lockUntil).getTime() - Date.now();
      const remainingMinutes = Math.max(1, Math.ceil(remainingMs / (60 * 1000)));
      return res.status(423).json({
        message: `Account is temporarily locked due to multiple failed login attempts. Please try again in ${remainingMinutes} minute${remainingMinutes > 1 ? 's' : ''}.`
      });
    }

    const isMatch = (user.role === 'User' && !user.hasPassword && user.isGoogleApproved)
      ? false
      : await user.matchPassword(password);
    if (!isMatch) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
      if (user.failedLoginAttempts >= 5) {
        user.lockUntil = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes lockout
        user.failedLoginAttempts = 0;
        await user.save();
        return res.status(423).json({
          message: 'Account has been temporarily locked for 15 minutes due to 5 consecutive failed login attempts.'
        });
      }
      await user.save();
      const remaining = 5 - user.failedLoginAttempts;
      return res.status(401).json({
        message: `Invalid email or password. ${remaining} attempt${remaining > 1 ? 's' : ''} remaining before account lockout.`
      });
    }

    // Reset failed login attempts and clear lockout on successful password match
    if (user.failedLoginAttempts > 0 || user.lockUntil) {
      user.failedLoginAttempts = 0;
      user.lockUntil = null;
    }

    // Check if account is in 15-day Recycle Bin grace period
    if (user.isDeleted) {
      if (user.deletionScheduledPermanentAt && new Date(user.deletionScheduledPermanentAt).getTime() > Date.now()) {
        const daysRemaining = Math.max(1, Math.ceil((new Date(user.deletionScheduledPermanentAt).getTime() - Date.now()) / (24 * 60 * 60 * 1000)));
        return res.status(200).json({
          code: 'ACCOUNT_RESTORE_REQUIRED',
          requiresRestore: true,
          email: user.email,
          daysRemaining,
          message: `Your account is scheduled for permanent deletion in ${daysRemaining} day${daysRemaining > 1 ? 's' : ''}. Would you like to restore it?`
        });
      } else {
        return res.status(403).json({ message: 'This account was permanently deleted.' });
      }
    }

    // Auto-reactivate deactivated account upon successful login
    if (user.isDeactivated || user.accountStatus === 'Deactivated') {
      user.isDeactivated = false;
      user.deactivatedAt = null;
      user.accountStatus = 'Active';
    }

    const getIsPermanentTrust = (role) => role === 'User';
    const checkTrustedDevice = (acct, rawToken) => {
      if (!rawToken || !Array.isArray(acct.trustedDevices) || acct.trustedDevices.length === 0) return false;
      const incomingHash = hashToken(String(rawToken).trim());
      const now = Date.now();
      return acct.trustedDevices.some((d) => {
        if (d.deviceTokenHash !== incomingHash) return false;
        if (d.expiresAt && new Date(d.expiresAt).getTime() <= now) return false;
        return true;
      });
    };

    const twoFactorMode = user.twoFactorMode || 'trusted_device';
    const deviceTrusted =
      twoFactorMode === 'trusted_device' && checkTrustedDevice(user, req.body?.deviceToken);
    const requires2FA = Boolean(user.twoFactorEnabled) && !deviceTrusted;

    if (requires2FA) {
      const otp = crypto.randomInt(100000, 999999).toString();
      console.log(`🔑 [2FA OTP] Generated login OTP code for ${user.email}: ${otp}`);
      try {
        const transporter = createTransporter();
        await transporter.sendMail({
          from: `"GymSync" <${process.env.EMAIL_USER}>`,
          to: user.email,
          subject: 'GymSync — 2FA Login Code',
          html: `
            <div style="font-family:Arial,sans-serif;max-width:500px;margin:0 auto;background:#0f172a;color:#f8fafc;padding:40px;border-radius:16px;border:1px solid #1e293b;">
              <h2 style="color:#3b82f6;margin-bottom:8px;">GymSync Login</h2>
              <p style="color:#94a3b8;margin-bottom:24px;">Your secure two-factor email verification code is below.</p>
              <div style="background:#1e293b;padding:24px;border-radius:12px;text-align:center;margin-bottom:24px;">
                <span style="font-size:2.5rem;font-weight:bold;color:#10b981;letter-spacing:8px;">${otp}</span>
              </div>
              <p style="color:#94a3b8;font-size:0.85rem;">This code expires in <strong style="color:#f59e0b;">5 minutes</strong>.</p>
            </div>
          `
        });
      } catch (e) {
        console.error('2FA email delivery failed:', e.message);
      }

      const hashedOtp = crypto.createHash('sha256').update(otp).digest('hex');
      user.otpCode = hashedOtp;
      user.otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
      user.otpVerified = false;
      user.otpAttempts = 0;
      user.lastOtpSentAt = new Date();
      await user.save();

      return res.json({
        code: 'TWO_FACTOR_OTP_REQUIRED',
        requiresOtp: true,
        email: user.email,
        role: user.role,
        twoFactorMode,
        canTrustDevice: twoFactorMode === 'trusted_device',
        trustDurationDays: getIsPermanentTrust(user.role) ? null : 30,
        tempToken: generateToken(user._id, '5m', user.role),
      });
    }

    await user.save();
    const token = generateToken(user._id, '30d', user.role);
    await createSession(user._id, token, req);

    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
      isGoogleApproved: Boolean(user.isGoogleApproved),
      hasPassword: user.hasPassword === true ? true : (user.hasPassword === false ? false : !user.isGoogleApproved),
      twoFactorEnabled: Boolean(user.twoFactorEnabled),
      twoFactorMode,
      disclaimerAcceptedAt: user.disclaimerAcceptedAt || null,
      disclaimerVersion: user.disclaimerVersion || null,
      token,
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'An internal error occurred during login. Please try again later.' });
  }
};

// @desc    Change or set password for current user
// @route   PUT /api/auth/change-password
// @access  Private
export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!newPassword) {
      return res.status(400).json({ message: 'New password is required' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ message: 'New password must be at least 8 characters long' });
    }

    const user = await findAccountById(req.user._id, {
      includeAdmin: true,
      roleHint: req.user.role,
    });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const accountHasPassword = user.hasPassword !== false && !(user.isGoogleApproved && user.hasPassword !== true);

    if (accountHasPassword) {
      if (!currentPassword) {
        return res.status(400).json({ message: 'Current password and new password are required' });
      }
      const isMatch = await user.matchPassword(currentPassword);
      if (!isMatch) {
        return res.status(401).json({ message: 'Current password is incorrect' });
      }
    }

    user.password = newPassword;
    user.hasPassword = true;
    await user.save();

    return res.json({
      message: accountHasPassword
        ? 'Password updated successfully'
        : 'Password set successfully. You can now sign in with email and password.',
      hasPassword: true,
    });
  } catch (error) {
    console.error('Password change error:', error);
    return res.status(500).json({ message: 'An internal error occurred while changing password.' });
  }
};

// @desc    Send OTP to email for password reset
// @route   POST /api/auth/forgot-password
// @access  Public
export const forgotPassword = async (req, res) => {
  const { email, role } = req.body;
  try {
    const normalizedEmail = email?.trim().toLowerCase();
    if (!normalizedEmail) {
      return res.status(400).json({ message: 'Email address is required.' });
    }

    const requestedRole = role ? normalizeRole(role) : null;
    const matchedAccounts = requestedRole
      ? [await findAccountByEmailAndRole(normalizedEmail, requestedRole)].filter(Boolean)
      : await findAccountsByEmail(normalizedEmail, { includeAdmin: true });

    // Anti-enumeration: return identical generic message if user does not exist
    if (matchedAccounts.length === 0) {
      return res.json({ message: 'If an account exists with this email address, a password reset code has been sent.' });
    }

    const otp = crypto.randomInt(100000, 999999).toString();

    try {
      const transporter = createTransporter();
      await transporter.verify();
      await transporter.sendMail({
        from: `"GymSync" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: 'GymSync — Password Reset OTP',
        html: `
          <div style="font-family:Arial,sans-serif;max-width:500px;margin:0 auto;background:#0f172a;color:#f8fafc;padding:40px;border-radius:16px;border:1px solid #1e293b;">
            <h2 style="color:#3b82f6;margin-bottom:8px;">GymSync Password Reset</h2>
            <p style="color:#94a3b8;margin-bottom:24px;">You requested a password reset for your GymSync account.</p>
            <div style="background:#1e293b;padding:24px;border-radius:12px;text-align:center;margin-bottom:24px;">
              <span style="font-size:2.5rem;font-weight:bold;color:#10b981;letter-spacing:8px;">${otp}</span>
            </div>
            <p style="color:#94a3b8;font-size:0.85rem;">This OTP expires in <strong style="color:#f59e0b;">10 minutes</strong>. Do not share it with anyone.</p>
            <p style="color:#64748b;font-size:0.75rem;margin-top:16px;">If you did not request a reset, you can safely ignore this email.</p>
          </div>
        `
      });
    } catch (eErr) {
      // Non-blocking log to ensure timing/status enumeration protection
      console.error('Password-reset email delivery failed:', eErr.message);
    }

    const hashedOtp = crypto.createHash('sha256').update(otp).digest('hex');
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await Promise.all(
      matchedAccounts.map((acc) => {
        acc.otpCode = hashedOtp;
        acc.otpExpiresAt = otpExpiresAt;
        acc.otpVerified = false;
        acc.otpAttempts = 0;
        acc.resetPasswordToken = null;
        acc.resetPasswordExpires = null;
        return acc.save();
      })
    );

    return res.json({ message: 'If an account exists with this email address, a password reset code has been sent.' });
  } catch (error) {
    console.error('Email send error:', error.message);
    return res.status(500).json({ message: 'An unexpected error occurred. Please try again.' });
  }
};

// @desc    Verify OTP
// @route   POST /api/auth/verify-otp
// @access  Public
export const verifyOTP = async (req, res) => {
  const { email, otp, role } = req.body;
  const normalizedEmail = email?.trim().toLowerCase();

  if (!normalizedEmail || !otp) {
    return res.status(400).json({ message: 'Email and OTP are required.' });
  }

  const inputHash = crypto.createHash('sha256').update(otp.toString().trim()).digest('hex');
  const now = new Date();

  // Prepare cryptographically secure single-use reset token
  const resetToken = crypto.randomBytes(32).toString('hex');
  const resetTokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');
  const resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000);

  const candidateModels = role
    ? [getModelByRole(role)]
    : (await findAccountsByEmail(normalizedEmail, { includeAdmin: true })).map((u) => getModelByRole(u.role));

  let matchedUser = null;
  for (const Model of candidateModels) {
    // ATOMIC MATCH & CLAIM: Exactly ONE concurrent request can match and consume the active OTP
    const updated = await Model.findOneAndUpdate(
      {
        email: normalizedEmail,
        otpCode: inputHash,
        otpExpiresAt: { $gt: now },
        otpAttempts: { $lt: 5 }
      },
      {
        $set: {
          otpCode: null,
          otpExpiresAt: null,
          otpVerified: false,
          otpAttempts: 0,
          resetPasswordToken: resetTokenHash,
          resetPasswordExpires: resetPasswordExpires
        }
      },
      { returnDocument: 'after' }
    );
    if (updated && !matchedUser) {
      matchedUser = updated;
    }
  }

  if (!matchedUser) {
    const existingList = await findAccountsByEmail(normalizedEmail, {
      includeAdmin: true,
      roles: role ? [role] : null,
    });
    const existing = existingList.find((u) => u.otpCode) || existingList[0];
    if (!existing || !existing.otpCode) {
      return res.status(400).json({ message: 'No active OTP request found.' });
    }
    const ExistingModel = getModelByRole(existing.role);

    if (existing.otpExpiresAt && new Date(existing.otpExpiresAt).getTime() <= Date.now()) {
      await ExistingModel.updateOne(
        { _id: existing._id },
        { $set: { otpCode: null, otpExpiresAt: null, otpAttempts: 0, otpVerified: false } }
      );
      return res.status(400).json({ message: 'OTP has expired. Please request a new one.' });
    }

    // Atomically increment failed attempts
    const failedUser = await ExistingModel.findOneAndUpdate(
      { _id: existing._id, otpCode: { $ne: null } },
      { $inc: { otpAttempts: 1 } },
      { returnDocument: 'after' }
    );

    const attempts = failedUser ? failedUser.otpAttempts : 5;
    if (attempts >= 5) {
      await ExistingModel.updateOne(
        { _id: existing._id },
        { $set: { otpCode: null, otpExpiresAt: null, otpAttempts: 0, otpVerified: false, resetPasswordToken: null, resetPasswordExpires: null } }
      );
      return res.status(429).json({ message: 'Too many incorrect attempts. This OTP has been invalidated. Please request a new one.' });
    }

    return res.status(400).json({ message: `Incorrect OTP. ${5 - attempts} attempts remaining.` });
  }

  return res.json({ message: 'OTP verified successfully.', resetToken, role: matchedUser.role });
};

// @desc    Reset password after OTP verification
// @route   POST /api/auth/reset-password
// @access  Public
export const resetPassword = async (req, res) => {
  const { email, newPassword, resetToken, role } = req.body;
  const normalizedEmail = email?.trim().toLowerCase();

  // Anti-enumeration: uniform invalid message for missing/malformed parameters
  if (!normalizedEmail || !resetToken || typeof resetToken !== 'string') {
    return res.status(400).json({ message: 'Invalid or expired password reset request.' });
  }

  if (!newPassword || newPassword.length < 8) {
    return res.status(400).json({ message: 'New password must be at least 8 characters long.' });
  }

  const tokenHash = crypto.createHash('sha256').update(resetToken.trim()).digest('hex');
  const now = new Date();

  // Hash new password using bcrypt before atomic update
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(newPassword, salt);

  const candidateModels = role
    ? [getModelByRole(role)]
    : (await findAccountsByEmail(normalizedEmail, { includeAdmin: true })).map((u) => getModelByRole(u.role));

  let updatedCount = 0;
  for (const Model of candidateModels) {
    const resUpdate = await Model.findOneAndUpdate(
      {
        email: normalizedEmail,
        resetPasswordToken: tokenHash,
        resetPasswordExpires: { $gt: now }
      },
      {
        $set: {
          password: hashedPassword,
          hasPassword: true,
          resetPasswordToken: null,
          resetPasswordExpires: null,
          otpCode: null,
          otpExpiresAt: null,
          otpAttempts: 0,
          otpVerified: false
        }
      },
      { returnDocument: 'after' }
    );
    if (resUpdate) {
      updatedCount += 1;
      await revokeAllUserSessions(resUpdate._id);
    }
  }

  if (updatedCount === 0) {
    return res.status(400).json({ message: 'Invalid or expired password reset request.' });
  }

  return res.json({ message: 'Password reset successful across your account(s). You may now log in.' });
};

// @desc    Google OAuth — login existing user OR signal new user needs registration
// @route   POST /api/auth/google
// @access  Public
export const googleAuth = async (req, res) => {
  const { credential, role, mode } = req.body;
  if (!credential) return res.status(400).json({ message: 'No Google credential provided.' });
  if (!process.env.GOOGLE_CLIENT_ID) {
    return res.status(500).json({ message: 'Google OAuth is not configured on the server.' });
  }

  try {
    const ticket = await getGoogleClient().verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID
    });
    const payload = ticket.getPayload();
    const rawEmail = payload?.email || '';
    const email = rawEmail.trim().toLowerCase();
    const { name, picture, email_verified } = payload || {};

    if (!email) {
      return res.status(400).json({ message: 'Google account did not provide an email address.' });
    }

    if (email_verified === false) {
      return res.status(403).json({ message: 'Google account email is not verified by Google.' });
    }

    const requestedRole = role ? normalizeRole(role) : null;
    const allMatches = await findAccountsByEmail(email, {
      includeAdmin: false,
      roles: ['User', 'GymOwner', 'GymTrainer', 'FitnessInstructor', 'StoreManager', 'ComplaintModerator'],
    });

    // If caller asked for a specific role and it does not exist yet, allow registering that role with the same Gmail
    if (requestedRole) {
      const exactMatch = allMatches.find((m) => m.role === requestedRole);
      if (!exactMatch) {
        return res.status(200).json({
          code: 'GOOGLE_REGISTRATION_REQUIRED',
          needsRegistration: true,
          googleData: {
            email,
            suggestedName: name || email.split('@')[0],
            picture,
            preferredRole: requestedRole,
          }
        });
      }
      // Log into that exact panel account
      const existing = exactMatch;
      if (existing.isDeleted) {
        return res.status(403).json({ message: 'This account is scheduled for deletion. Please restore it with your password or contact support.' });
      }
      if (existing.isBanned) {
        if (!existing.bannedUntil || new Date(existing.bannedUntil).getTime() > Date.now()) {
          return res.status(403).json({
            message: `Account is suspended${existing.bannedUntil ? ' until ' + new Date(existing.bannedUntil).toLocaleDateString() : ''}.${existing.banReason ? ' Reason: ' + existing.banReason : ''}`
          });
        }
        existing.isBanned = false;
        existing.bannedUntil = null;
        existing.banReason = '';
      }
      let dirty = false;
      if (picture && existing.profilePic !== picture) {
        existing.profilePic = picture;
        dirty = true;
      }
      if (!existing.isEmailVerified) {
        existing.isEmailVerified = true;
        dirty = true;
      }
      if (dirty) await existing.save();

      const token = generateToken(existing._id, '30d', existing.role);
      await createSession(existing._id, token, req);
      return res.json({
        _id: existing._id,
        name: existing.name,
        email: existing.email,
        role: existing.role,
        isEmailVerified: existing.isEmailVerified,
        isGoogleApproved: Boolean(existing.isGoogleApproved),
        hasPassword: existing.hasPassword === true ? true : (existing.hasPassword === false ? false : !existing.isGoogleApproved),
        disclaimerAcceptedAt: existing.disclaimerAcceptedAt || null,
        disclaimerVersion: existing.disclaimerVersion || null,
        token,
      });
    }

    // No specific role requested:
    // If in signup mode or multiple panel accounts exist, let user pick an existing panel OR register a new panel role
    const selfRoles = ['User', 'GymOwner'];
    const existingRoles = allMatches.map((m) => m.role);
    const availableNewRoles = selfRoles.filter((r) => !existingRoles.includes(r));

    if (allMatches.length === 0) {
      return res.status(200).json({
        code: 'GOOGLE_REGISTRATION_REQUIRED',
        needsRegistration: true,
        googleData: {
          email,
          suggestedName: name || email.split('@')[0],
          picture
        }
      });
    }

    if (allMatches.length > 1 || (mode === 'signup' && availableNewRoles.length > 0)) {
      return res.status(200).json({
        code: 'GOOGLE_PANEL_CHOICE_REQUIRED',
        needsGooglePanelChoice: true,
        existingRoles,
        availableNewRoles,
        googleData: {
          email,
          suggestedName: name || email.split('@')[0],
          picture
        }
      });
    }

    // Single matching panel account and not in signup mode -> log them in directly
    const existing = allMatches[0];
    if (existing.isDeleted) {
      return res.status(403).json({ message: 'This account is scheduled for deletion. Please restore it with your password or contact support.' });
    }
    if (existing.isBanned) {
      if (!existing.bannedUntil || new Date(existing.bannedUntil).getTime() > Date.now()) {
        return res.status(403).json({
          message: `Account is suspended${existing.bannedUntil ? ' until ' + new Date(existing.bannedUntil).toLocaleDateString() : ''}.${existing.banReason ? ' Reason: ' + existing.banReason : ''}`
        });
      }
      existing.isBanned = false;
      existing.bannedUntil = null;
      existing.banReason = '';
    }

    let dirty = false;
    if (picture && existing.profilePic !== picture) {
      existing.profilePic = picture;
      dirty = true;
    }
    if (!existing.isEmailVerified) {
      existing.isEmailVerified = true;
      dirty = true;
    }
    if (dirty) {
      await existing.save();
    }
    const token = generateToken(existing._id, '30d', existing.role);
    await createSession(existing._id, token, req);
    return res.json({
      _id: existing._id,
      name: existing.name,
      email: existing.email,
      role: existing.role,
      isEmailVerified: existing.isEmailVerified,
      isGoogleApproved: Boolean(existing.isGoogleApproved),
      hasPassword: existing.hasPassword === true ? true : (existing.hasPassword === false ? false : !existing.isGoogleApproved),
      disclaimerAcceptedAt: existing.disclaimerAcceptedAt || null,
      disclaimerVersion: existing.disclaimerVersion || null,
      token,
    });
  } catch (error) {
    console.error('Google auth error:', error.message);
    if (
      error.message?.includes('Token used too') ||
      error.message?.includes('Invalid token') ||
      error.message?.includes('Wrong recipient') ||
      error.message?.includes('Wrong number of segments')
    ) {
      return res.status(401).json({ message: 'Google token verification failed. Please sign in again.' });
    }
    res.status(500).json({ message: 'Server error during Google sign-in. Please try again.' });
  }
};

// @desc    Complete Google registration with chosen role + display name
// @route   POST /api/auth/google/register
// @access  Public
export const googleRegister = async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const displayName = String(req.body?.displayName || '').trim();
  const { role, picture } = req.body;

  if (!email || !displayName || !role) {
    return res.status(400).json({ message: 'Email, display name, and role are required.' });
  }

  const RESERVED_NAMES = ['ai trainer', 'gym support'];
  if (RESERVED_NAMES.includes(displayName.toLowerCase())) {
    return res.status(400).json({ message: 'This name is reserved. Please choose a different name.' });
  }

  try {
    // Map frontend role values to backend enum (strictly non-privileged roles)
    const roleMap = {
      user: 'User', User: 'User', gym_owner: 'GymOwner', GymOwner: 'GymOwner'
    };
    const backendRole = roleMap[role] || 'User';
    const TargetModel = getModelByRole(backendRole);

    // Check uniqueness ONLY within this target panel collection (same Gmail can exist in another panel)
    const emailExists = await TargetModel.findOne({ email });
    if (emailExists) {
      return res.status(400).json({ message: `An account with this email already exists for ${backendRole}. Please log in instead.` });
    }

    const randomPwd = crypto.randomBytes(20).toString('hex');
    const user = await TargetModel.create({
      name: displayName,
      email,
      password: randomPwd,
      role: backendRole,
      isEmailVerified: true,
      isGoogleApproved: true,
      hasPassword: false,
      profilePic: picture || ''
    });

    const token = generateToken(user._id, '30d', user.role);
    await createSession(user._id, token, req);

    res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
      isGoogleApproved: true,
      hasPassword: false,
      disclaimerAcceptedAt: user.disclaimerAcceptedAt || null,
      disclaimerVersion: user.disclaimerVersion || null,
      token,
    });
  } catch (error) {
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0];
      if (field === 'email') {
        return res.status(400).json({ message: 'An account with this email already exists in this panel. Please log in instead.' });
      }
      if (field === 'name') {
        return res.status(400).json({ message: 'This display name is already taken in this panel. Please choose a different name.' });
      }
      return res.status(400).json({ message: 'Unable to create this account.' });
    }
    console.error('Google registration error:', error);
    res.status(500).json({ message: 'An internal error occurred during Google registration.' });
  }
};

// @desc    Get current logged in user session (authoritative profile validation)
// @route   GET /api/auth/me
// @access  Private
export const getMe = async (req, res) => {
  try {
    const user = await findAccountById(req.user._id, {
      select: '-password',
      includeAdmin: true,
      roleHint: req.user.role,
    });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      profilePic: user.profilePic,
      isEmailVerified: user.isEmailVerified,
      isGoogleApproved: user.isGoogleApproved,
      isBanned: user.isBanned,
      isGoogleApproved: Boolean(user.isGoogleApproved),
      hasPassword: user.hasPassword === true ? true : (user.hasPassword === false ? false : !user.isGoogleApproved),
      twoFactorEnabled: Boolean(user.twoFactorEnabled),
      twoFactorMode: user.twoFactorMode || 'trusted_device',
      trustedDeviceCount: Array.isArray(user.trustedDevices)
        ? user.trustedDevices.filter((d) => !d.expiresAt || new Date(d.expiresAt).getTime() > Date.now()).length
        : 0,
      disclaimerAcceptedAt: user.disclaimerAcceptedAt || null,
      disclaimerVersion: user.disclaimerVersion || null
    });
  } catch (error) {
    console.error('getMe error:', error);
    res.status(500).json({ message: 'An internal error occurred while fetching user profile.' });
  }
};
// To be concatenated with authController.js

// @desc    Verify 2FA OTP and issue final JWT
// @route   POST /api/auth/verify-login-otp
// @access  Public
export const verifyLoginOtp = async (req, res) => {
  const { email, otp, tempToken, role } = req.body;
  if (!email?.trim() || !otp) {
    return res.status(400).json({ message: 'Email and OTP are required' });
  }

  try {
    let user = null;
    if (tempToken) {
      try {
        const decoded = jwt.verify(tempToken, process.env.JWT_SECRET);
        user = await findAccountById(decoded.id, { includeAdmin: true, roleHint: decoded.role || role || null });
      } catch {
        // Fallback to email/role lookup if tempToken is expired/invalid
      }
    }
    if (!user) {
      const matches = await findAccountsByEmail(email.trim().toLowerCase(), {
        includeAdmin: true,
        roles: role ? [role] : null,
      });
      user = matches.find((u) => Boolean(u.otpCode)) || matches[0] || null;
    }

    if (!user || !user.otpCode) {
      return res.status(400).json({ message: 'Invalid or expired OTP. Please log in again.' });
    }

    if (user.otpExpiresAt && new Date(user.otpExpiresAt).getTime() <= Date.now()) {
      user.otpCode = null;
      user.otpExpiresAt = null;
      user.otpAttempts = 0;
      await user.save();
      return res.status(400).json({ message: 'OTP has expired. Please request a new one or log in again.' });
    }

    const inputHash = crypto.createHash('sha256').update(otp.toString().trim()).digest('hex');
    
    if (user.otpCode !== inputHash) {
      user.otpAttempts = (user.otpAttempts || 0) + 1;
      if (user.otpAttempts >= 3) {
        user.otpCode = null;
        user.otpExpiresAt = null;
        user.otpAttempts = 0;
        await user.save();
        return res.status(429).json({ message: 'Too many incorrect OTP attempts. This code has been invalidated. Please log in again.' });
      }
      await user.save();
      const remaining = 3 - user.otpAttempts;
      return res.status(400).json({
        message: `Invalid OTP code. ${remaining} attempt${remaining > 1 ? 's' : ''} remaining.`,
        attemptsRemaining: remaining
      });
    }

    // Success - consume OTP immediately
    user.otpCode = null;
    user.otpExpiresAt = null;
    user.otpAttempts = 0;
    user.otpVerified = true;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;

    // Optional trusted device registration (Email 2FA only)
    let trustedDeviceToken = null;
    const effectiveMode = user.twoFactorMode || 'trusted_device';
    if (req.body?.trustThisDevice && effectiveMode === 'trusted_device') {
      trustedDeviceToken = crypto.randomBytes(32).toString('hex');
      const isPermanent = user.role === 'User';
      const ua = String(req.headers['user-agent'] || '').slice(0, 180);
      const label = /mobile|android|iphone/i.test(ua)
        ? 'Mobile Browser'
        : /chrome/i.test(ua)
          ? 'Chrome Browser'
          : /firefox/i.test(ua)
            ? 'Firefox Browser'
            : /safari/i.test(ua)
              ? 'Safari Browser'
              : 'Trusted Browser';
      const existingDevices = Array.isArray(user.trustedDevices) ? user.trustedDevices : [];
      const activeDevices = existingDevices.filter((d) => !d.expiresAt || new Date(d.expiresAt).getTime() > Date.now());
      activeDevices.push({
        deviceTokenHash: hashToken(trustedDeviceToken),
        label,
        userAgent: ua,
        ipAddress: String(req.ip || req.headers['x-forwarded-for'] || '').slice(0, 64),
        trustedAt: new Date(),
        expiresAt: isPermanent ? null : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      });
      user.trustedDevices = activeDevices.slice(-10);
    }

    await user.save();

    const token = generateToken(user._id, '30d', user.role);
    await createSession(user._id, token, req);

    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
      isGoogleApproved: Boolean(user.isGoogleApproved),
      hasPassword: user.hasPassword === true ? true : (user.hasPassword === false ? false : !user.isGoogleApproved),
      twoFactorEnabled: Boolean(user.twoFactorEnabled),
      twoFactorMode: effectiveMode,
      disclaimerAcceptedAt: user.disclaimerAcceptedAt || null,
      disclaimerVersion: user.disclaimerVersion || null,
      token,
      ...(trustedDeviceToken ? { trustedDeviceToken } : {}),
    });

  } catch (error) {
    console.error('verifyLoginOtp error:', error);
    res.status(500).json({ message: 'Failed to verify OTP' });
  }
};

// @desc    Resend 2FA OTP with 60-second cooldown
// @route   POST /api/auth/resend-login-otp
// @access  Public
export const resendLoginOtp = async (req, res) => {
  const { email, tempToken, role } = req.body;
  if (!email?.trim()) {
    return res.status(400).json({ message: 'Email is required.' });
  }

  try {
    let decodedTemp = null;
    if (tempToken) {
      try {
        decodedTemp = jwt.verify(tempToken, process.env.JWT_SECRET);
      } catch (tokErr) {
        return res.status(401).json({ message: 'Session expired. Please log in again.' });
      }
    }

    let user = null;
    if (decodedTemp?.id) {
      user = await findAccountById(decodedTemp.id, { includeAdmin: true, roleHint: decodedTemp.role || role || null });
    }
    if (!user) {
      const matches = await findAccountsByEmail(email.trim().toLowerCase(), {
        includeAdmin: true,
        roles: role ? [role] : null,
      });
      user = matches[0] || null;
    }
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    // Check 60-second cooldown
    const COOLDOWN_MS = 60 * 1000;
    if (user.lastOtpSentAt) {
      const elapsed = Date.now() - new Date(user.lastOtpSentAt).getTime();
      if (elapsed < COOLDOWN_MS) {
        const waitSeconds = Math.ceil((COOLDOWN_MS - elapsed) / 1000);
        return res.status(429).json({
          message: `Please wait ${waitSeconds} second${waitSeconds > 1 ? 's' : ''} before requesting a new OTP.`,
          secondsRemaining: waitSeconds
        });
      }
    }

    const otp = crypto.randomInt(100000, 999999).toString();
    try {
      const transporter = createTransporter();
      await transporter.sendMail({
        from: `"GymSync" <${process.env.EMAIL_USER}>`,
        to: user.email,
        subject: 'GymSync — 2FA Login Code',
        html: `
          <div style="font-family:Arial,sans-serif;max-width:500px;margin:0 auto;background:#0f172a;color:#f8fafc;padding:40px;border-radius:16px;border:1px solid #1e293b;">
            <h2 style="color:#3b82f6;margin-bottom:8px;">GymSync Login Code</h2>
            <p style="color:#94a3b8;margin-bottom:24px;">Your new two-factor authentication code is below.</p>
            <div style="background:#1e293b;padding:24px;border-radius:12px;text-align:center;margin-bottom:24px;">
              <span style="font-size:2.5rem;font-weight:bold;color:#10b981;letter-spacing:8px;">${otp}</span>
            </div>
            <p style="color:#94a3b8;font-size:0.85rem;">This code expires in <strong style="color:#f59e0b;">5 minutes</strong>.</p>
          </div>
        `
      });
    } catch (e) {
      console.error('2FA resend email delivery failed:', e.message);
    }

    const hashedOtp = crypto.createHash('sha256').update(otp).digest('hex');
    user.otpCode = hashedOtp;
    user.otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
    user.otpVerified = false;
    user.otpAttempts = 0;
    user.lastOtpSentAt = new Date();
    await user.save();

    return res.json({
      message: 'A new security code has been sent to your email.',
      tempToken: generateToken(user._id, '5m', user.role)
    });
  } catch (error) {
    console.error('resendLoginOtp error:', error);
    return res.status(500).json({ message: 'Failed to resend OTP. Please try again.' });
  }
};

// @desc    Self-restore account from 15-day Recycle Bin grace period
// @route   POST /api/auth/restore-self
// @access  Public
export const restoreSelfAccount = async (req, res) => {
  const { email, password, role } = req.body;
  if (!email?.trim() || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  try {
    const matches = await findAccountsByEmail(email.trim().toLowerCase(), {
      includeAdmin: true,
      roles: role ? [role] : null,
    });
    let user = null;
    for (const candidate of matches) {
      if (await candidate.matchPassword(password)) {
        user = candidate;
        break;
      }
    }
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    if (!user.isDeleted) {
      return res.status(400).json({ message: 'Account is already active' });
    }

    if (user.deletionScheduledPermanentAt && new Date(user.deletionScheduledPermanentAt).getTime() <= Date.now()) {
      return res.status(403).json({ message: 'The 15-day recovery window has expired. This account was permanently deleted.' });
    }

    user.isDeleted = false;
    user.deletedAt = null;
    user.deletionScheduledPermanentAt = null;
    user.deletedBy = null;
    user.accountStatus = user.isBanned ? 'Banned' : 'Active';
    await user.save();

    res.json({
      message: 'Welcome back! Your account has been restored successfully.',
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token: generateToken(user._id, '30d', user.role)
    });
  } catch (error) {
    console.error('restoreSelfAccount error:', error);
    res.status(500).json({ message: 'Failed to restore account. Please try again later.' });
  }
};

// @desc    Verify signup email OTP and create account in target panel collection
// @route   POST /api/auth/verify-signup-otp
// @access  Public
export const verifySignupOtp = async (req, res) => {
  const { email, otp, role } = req.body;
  if (!email?.trim() || !otp) {
    return res.status(400).json({ message: 'Email and verification code are required' });
  }

  try {
    await checkDBConnection();
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedRole = role ? normalizeRole(role) : null;
    const pendingQuery = normalizedRole
      ? { email: normalizedEmail, role: normalizedRole }
      : { email: normalizedEmail };

    const pending = await PendingSignup.findOne(pendingQuery).sort({ updatedAt: -1 });

    if (!pending || !pending.otpCode) {
      return res.status(400).json({ message: 'No pending verification found for this email. Please sign up again.' });
    }

    if (pending.otpExpiresAt && new Date(pending.otpExpiresAt).getTime() <= Date.now()) {
      return res.status(400).json({ message: 'Verification code has expired. Please request a new one.' });
    }

    const inputHash = hashToken(otp);

    if (pending.otpCode !== inputHash) {
      pending.otpAttempts = (pending.otpAttempts || 0) + 1;
      if (pending.otpAttempts >= 3) {
        await PendingSignup.deleteOne({ _id: pending._id });
        return res.status(429).json({
          message: 'Too many incorrect attempts. This verification code has been invalidated. Please sign up again.'
        });
      }
      await pending.save();
      const remaining = 3 - pending.otpAttempts;
      return res.status(400).json({
        message: `Invalid verification code. ${remaining} attempt${remaining > 1 ? 's' : ''} remaining.`,
        attemptsRemaining: remaining
      });
    }

    // OTP verified! Now create the account in its isolated panel collection
    const TargetModel = getModelByRole(pending.role);

    const existingEmail = await TargetModel.findOne({ email: normalizedEmail });
    if (existingEmail) {
      await PendingSignup.deleteOne({ _id: pending._id });
      return res.status(400).json({ message: `An account with this email already exists for ${pending.role}.` });
    }

    const existingName = await TargetModel.findOne({ name: pending.name })
      .collation({ locale: 'en', strength: 2 });
    if (existingName) {
      return res.status(400).json({ message: 'This username was just taken in this panel. Please sign up with a different name.' });
    }

    const user = await TargetModel.create({
      name: pending.name,
      email: normalizedEmail,
      password: pending.passwordHash,
      role: pending.role,
      recoveryEmail: normalizedEmail,
      isEmailVerified: true,
      otpCode: null,
      otpExpiresAt: null,
      otpAttempts: 0,
      otpPurpose: null,
    });

    await PendingSignup.deleteOne({ _id: pending._id });

    const token = generateToken(user._id, '30d', user.role);
    await createSession(user._id, token, req);

    res.status(201).json({
      message: 'Email verified successfully! Your account has been created.',
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isEmailVerified: true,
      token
    });
  } catch (error) {
    console.error('verifySignupOtp error:', error);
    res.status(500).json({ message: 'Failed to verify signup code' });
  }
};

// @desc    Resend signup email OTP
// @route   POST /api/auth/resend-signup-otp
// @access  Public
export const resendSignupOtp = async (req, res) => {
  const { email, role } = req.body;
  if (!email?.trim()) {
    return res.status(400).json({ message: 'Email is required' });
  }

  try {
    await checkDBConnection();
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedRole = role ? normalizeRole(role) : null;
    const pendingQuery = normalizedRole
      ? { email: normalizedEmail, role: normalizedRole }
      : { email: normalizedEmail };

    const pending = await PendingSignup.findOne(pendingQuery).sort({ updatedAt: -1 });
    if (!pending) {
      return res.status(404).json({ message: 'No pending signup found. Please register first.' });
    }

    // 60-second cooldown
    const COOLDOWN_MS = 60 * 1000;
    if (pending.lastOtpSentAt) {
      const elapsed = Date.now() - new Date(pending.lastOtpSentAt).getTime();
      if (elapsed < COOLDOWN_MS) {
        const waitSeconds = Math.ceil((COOLDOWN_MS - elapsed) / 1000);
        return res.status(429).json({
          message: `Please wait ${waitSeconds} second${waitSeconds > 1 ? 's' : ''} before requesting a new code.`,
          secondsRemaining: waitSeconds
        });
      }
    }

    const otp = generateSecureOtp(6);
    const hashedOtp = hashToken(otp);

    pending.otpCode = hashedOtp;
    pending.otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
    pending.otpAttempts = 0;
    pending.lastOtpSentAt = new Date();
    await pending.save();

    try {
      const transporter = createTransporter();
      await transporter.sendMail({
        from: `"GymSync" <${process.env.EMAIL_USER}>`,
        to: pending.email,
        subject: 'GymSync — Email Verification Code',
        html: `
          <div style="font-family:Arial,sans-serif;max-width:500px;margin:0 auto;background:#0f172a;color:#f8fafc;padding:40px;border-radius:16px;border:1px solid #1e293b;">
            <h2 style="color:#3b82f6;margin-bottom:8px;">GymSync Verification Code</h2>
            <p style="color:#94a3b8;margin-bottom:24px;">Your new account verification code is below.</p>
            <div style="background:#1e293b;padding:24px;border-radius:12px;text-align:center;margin-bottom:24px;">
              <span style="font-size:2.5rem;font-weight:bold;color:#10b981;letter-spacing:8px;">${otp}</span>
            </div>
            <p style="color:#94a3b8;font-size:0.85rem;">This code expires in <strong style="color:#f59e0b;">5 minutes</strong>.</p>
          </div>
        `
      });
    } catch (e) {
      console.warn('Resend verification email error:', e.message);
    }

    res.json({ message: 'A new verification code has been sent to your email.' });
  } catch (error) {
    console.error('resendSignupOtp error:', error);
    res.status(500).json({ message: 'Failed to resend verification code' });
  }
};

// @desc    Get user's recognized active sessions
// @route   GET /api/auth/sessions
// @access  Private
export const getMySessions = async (req, res) => {
  try {
    const sessions = await getUserSessions(req.user._id, req.token);
    res.json({ sessions });
  } catch (error) {
    console.error('getMySessions error:', error);
    res.status(500).json({ message: 'Failed to fetch sessions' });
  }
};

// @desc    Revoke a specific device session
// @route   DELETE /api/auth/sessions/:id
// @access  Private
export const revokeSession = async (req, res) => {
  try {
    const session = await revokeSessionById(req.params.id, req.user._id);
    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }
    res.json({ message: 'Session revoked successfully' });
  } catch (error) {
    console.error('revokeSession error:', error);
    res.status(500).json({ message: 'Failed to revoke session' });
  }
};

// @desc    Revoke all other sessions
// @route   POST /api/auth/sessions/revoke-others
// @access  Private
export const revokeOtherSessions = async (req, res) => {
  try {
    await revokeAllOtherSessions(req.user._id, req.token);
    res.json({ message: 'All other sessions have been revoked' });
  } catch (error) {
    console.error('revokeOtherSessions error:', error);
    res.status(500).json({ message: 'Failed to revoke other sessions' });
  }
};

// @desc    Toggle two-factor verification
// @route   PUT /api/auth/two-factor
// @access  Private
export const updateMyProfile = async (req, res) => {
  try {
    const trimmedName = String(req.body?.name || '').trim();
    if (!trimmedName || trimmedName.length < 2) {
      return res.status(400).json({ message: 'Name must be at least 2 characters.' });
    }
    req.user.name = trimmedName;
    await req.user.save();
    res.json({
      _id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
      twoFactorEnabled: Boolean(req.user.twoFactorEnabled)
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Username is already taken in this panel' });
    }
    console.error('updateMyProfile error:', error);
    res.status(500).json({ message: 'Failed to update profile' });
  }
};

export const updateTwoFactor = async (req, res) => {
  try {
    const { enabled, mode, action, otpCode } = req.body;
    const validModes = ['trusted_device', 'every_login'];

    // Mode-only update while keeping 2FA active
    if (mode && validModes.includes(mode) && enabled === undefined) {
      req.user.twoFactorMode = mode;
      if (mode === 'every_login') {
        req.user.trustedDevices = [];
      }
      await req.user.save();
      return res.json({
        message: mode === 'trusted_device'
          ? 'Email 2FA set to Trusted Devices.'
          : 'Email 2FA set to Every Login.',
        twoFactorEnabled: Boolean(req.user.twoFactorEnabled),
        twoFactorMode: req.user.twoFactorMode,
      });
    }

    // Turning OFF 2-Step requires completing Email OTP verification
    if (enabled === false && req.user.twoFactorEnabled) {
      if (action === 'send_disable_otp' || !otpCode) {
        const otp = generateSecureOtp(6);
        req.user.otpCode = hashToken(otp);
        req.user.otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
        await req.user.save();

        try {
          const transporter = createTransporter();
          await transporter.sendMail({
            from: `"GymSync Security" <${process.env.EMAIL_USER}>`,
            to: req.user.email,
            subject: 'GymSync — Confirm Turning OFF 2-Step Verification',
            html: `<p>Your 6-digit code to turn OFF 2-Step Email Verification is: <strong style="font-size:20px;letter-spacing:4px;">${otp}</strong> (expires in 5 minutes).</p>`
          });
        } catch (mailErr) {
          console.warn('2FA disable OTP email warning:', mailErr.message);
        }

        return res.status(200).json({
          requiresOtp: true,
          message: `Verification code sent to ${req.user.email}. Enter it to turn OFF 2-Step Verification.`
        });
      }

      const trimmedOtp = String(otpCode).trim();
      const isValidOtp =
        req.user.otpCode &&
        req.user.otpExpiresAt &&
        new Date(req.user.otpExpiresAt).getTime() > Date.now() &&
        req.user.otpCode === hashToken(trimmedOtp);

      if (!isValidOtp) {
        return res.status(400).json({ message: 'Invalid or expired 2-Step verification code.' });
      }

      req.user.otpCode = null;
      req.user.otpExpiresAt = null;
      req.user.trustedDevices = [];
    }

    if (enabled !== undefined) {
      req.user.twoFactorEnabled = Boolean(enabled);
    }
    if (mode && validModes.includes(mode)) {
      req.user.twoFactorMode = mode;
    }
    await req.user.save();

    res.json({
      message: `Email 2-Step verification ${req.user.twoFactorEnabled ? 'enabled' : 'disabled'} successfully`,
      twoFactorEnabled: req.user.twoFactorEnabled,
      twoFactorMode: req.user.twoFactorMode || 'trusted_device',
    });
  } catch (error) {
    console.error('updateTwoFactor error:', error);
    res.status(500).json({ message: 'Failed to update two-factor settings' });
  }
};

export const getTrustedDevices = async (req, res) => {
  try {
    const now = Date.now();
    const devices = (Array.isArray(req.user.trustedDevices) ? req.user.trustedDevices : [])
      .filter((d) => !d.expiresAt || new Date(d.expiresAt).getTime() > now)
      .map((d) => ({
        _id: d._id,
        label: d.label,
        userAgent: d.userAgent,
        ipAddress: d.ipAddress,
        trustedAt: d.trustedAt,
        expiresAt: d.expiresAt || null,
      }));
    res.json({ devices });
  } catch (error) {
    console.error('getTrustedDevices error:', error);
    res.status(500).json({ message: 'Failed to fetch trusted devices' });
  }
};

export const revokeTrustedDevice = async (req, res) => {
  try {
    const { id } = req.params;
    const before = Array.isArray(req.user.trustedDevices) ? req.user.trustedDevices.length : 0;
    req.user.trustedDevices = (Array.isArray(req.user.trustedDevices) ? req.user.trustedDevices : [])
      .filter((d) => String(d._id) !== String(id));
    if (req.user.trustedDevices.length === before) {
      return res.status(404).json({ message: 'Trusted device not found' });
    }
    await req.user.save();
    res.json({ message: 'Trusted device removed successfully' });
  } catch (error) {
    console.error('revokeTrustedDevice error:', error);
    res.status(500).json({ message: 'Failed to remove trusted device' });
  }
};


