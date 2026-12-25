import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import connectDB from '../config/db.js';
import PendingSignup from '../models/PendingSignup.js';
import RateLimit from '../models/RateLimit.js';
import {
  User,
  GymOwner,
  GymTrainer,
  FitnessInstructor,
  StoreManager,
  ComplaintModerator,
  Admin,
  SuperAdmin,
} from '../models/PanelAccounts.js';
import { hashToken } from '../utils/cryptoUtils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const BASE_URL = 'http://localhost:5000';
const results = [];

function record(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? '✅' : '❌'} ${name}${detail ? ` — ${detail}` : ''}`);
}

async function api(pathUrl, { method = 'GET', body = null, token = null } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE_URL}${pathUrl}`, {
    method,
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  return { status: res.status, ok: res.ok, data };
}

async function run() {
  await connectDB();
  await RateLimit.deleteMany({});
  const testEmail = `daily.tester.${Date.now()}@gmail.com`;
  const testPass = 'TestPass@123';
  const tempTrainerEmail = `daily.trainer.${Date.now()}@gymsync.com`;
  const tempInstructorEmail = `daily.instructor.${Date.now()}@gymsync.com`;

  try {
    // ------------------------------------------------------------------
    // SCENARIO 1: New User signup -> NOT created until email OTP verified
    // ------------------------------------------------------------------
    const regUser = await api('/api/auth/register', {
      method: 'POST',
      body: { name: `DailyUser_${Date.now()}`, email: testEmail, password: testPass, role: 'User' },
    });
    record(
      '1. User Signup initiates OTP without creating account',
      regUser.ok && regUser.data.requiresEmailVerification === true && !regUser.data.token,
      `status=${regUser.status}`
    );

    const userInDbBefore = await User.findOne({ email: testEmail });
    const pendingUser = await PendingSignup.findOne({ email: testEmail, role: 'User' });
    record(
      '1b. User NOT in users collection before verification, IS in pending_signups',
      !userInDbBefore && Boolean(pendingUser),
      `inUsers=${!!userInDbBefore}, inPending=${!!pendingUser}`
    );

    const loginBeforeVerify = await api('/api/auth/login', {
      method: 'POST',
      body: { email: testEmail, password: testPass },
    });
    record('1c. Login before email verification is rejected', loginBeforeVerify.status === 401, `status=${loginBeforeVerify.status}`);

    // Set known OTP on PendingSignup to simulate reading email
    const otp1 = '123456';
    pendingUser.otpCode = hashToken(otp1);
    await pendingUser.save();

    const verifyUser = await api('/api/auth/verify-signup-otp', {
      method: 'POST',
      body: { email: testEmail, otp: otp1, role: 'User' },
    });
    const userInDbAfter = await User.findOne({ email: testEmail });
    record(
      '1d. Verify OTP creates User account in users collection & returns token',
      verifyUser.status === 201 && Boolean(verifyUser.data.token) && Boolean(userInDbAfter),
      `role=${verifyUser.data.role}`
    );

    // User daily actions: /me, posts, gyms, profile update
    const userToken = verifyUser.data.token;
    const userMe = await api('/api/auth/me', { token: userToken });
    const userGyms = await api('/api/gyms', { token: userToken });
    const userPosts = await api('/api/posts', { token: userToken });
    const userProfileUpdate = await api('/api/users/profile', {
      method: 'PUT',
      token: userToken,
      body: { city: 'Lahore', bio: 'Daily test user' },
    });
    record(
      '1e. User daily actions (/me, gyms, posts, profile update)',
      userMe.ok && userGyms.ok && userPosts.ok && userProfileUpdate.ok,
      `me=${userMe.status}, gyms=${userGyms.status}, posts=${userPosts.status}, profile=${userProfileUpdate.status}`
    );

    // ------------------------------------------------------------------
    // SCENARIO 2: Same Gmail registers as GymOwner + duplicate User blocked
    // ------------------------------------------------------------------
    const dupUser = await api('/api/auth/register', {
      method: 'POST',
      body: { name: `DupUser_${Date.now()}`, email: testEmail, password: testPass, role: 'User' },
    });
    record('2a. Duplicate User with same email is blocked', dupUser.status === 400, `status=${dupUser.status}`);

    const regOwner = await api('/api/auth/register', {
      method: 'POST',
      body: { name: `DailyOwner_${Date.now()}`, email: testEmail, password: testPass, role: 'GymOwner' },
    });
    record(
      '2b. Same Gmail can register as GymOwner (separate panel)',
      regOwner.ok && regOwner.data.requiresEmailVerification === true,
      `status=${regOwner.status}`
    );

    const pendingOwner = await PendingSignup.findOne({ email: testEmail, role: 'GymOwner' });
    const otp2 = '654321';
    pendingOwner.otpCode = hashToken(otp2);
    await pendingOwner.save();

    const verifyOwner = await api('/api/auth/verify-signup-otp', {
      method: 'POST',
      body: { email: testEmail, otp: otp2, role: 'GymOwner' },
    });
    const ownerInDb = await GymOwner.findOne({ email: testEmail });
    record(
      '2c. GymOwner created in gym_owners collection (separate from users)',
      verifyOwner.status === 201 && Boolean(ownerInDb) && ownerInDb.role === 'GymOwner',
      `ownerId=${ownerInDb?._id}`
    );

    // Multi-panel login without role -> asks user to pick panel
    const multiLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: testEmail, password: testPass },
    });
    record(
      '2d. Login with shared Gmail prompts panel selection',
      multiLogin.ok && multiLogin.data.requiresRoleSelection === true &&
      multiLogin.data.availableRoles?.includes('User') &&
      multiLogin.data.availableRoles?.includes('GymOwner'),
      `roles=${JSON.stringify(multiLogin.data.availableRoles)}`
    );

    // Login as GymOwner specifically & test GymOwner endpoints
    const ownerLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: testEmail, password: testPass, role: 'GymOwner' },
    });
    const ownerMe = await api('/api/auth/me', { token: ownerLogin.data.token });
    const ownerMembers = await api('/api/gym-owner/members', { token: ownerLogin.data.token });
    const ownerPayments = await api('/api/gym-owner/payments', { token: ownerLogin.data.token });
    record(
      '2e. GymOwner login & panel endpoints (/me, /members, /payments)',
      ownerLogin.ok && ownerMe.data.role === 'GymOwner' && ownerMembers.ok && ownerPayments.ok,
      `meRole=${ownerMe.data.role}, members=${ownerMembers.status}, payments=${ownerPayments.status}`
    );

    // ------------------------------------------------------------------
    // SCENARIO 3: StoreManager Panel (store@gymsync.com)
    // ------------------------------------------------------------------
    const storeLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'store@gymsync.com', password: 'Store@1234' },
    });
    const storeMe = await api('/api/auth/me', { token: storeLogin.data.token });
    const storeProducts = await api('/api/store/products', { token: storeLogin.data.token });
    record(
      '3. StoreManager login & store endpoints',
      storeLogin.ok && storeMe.data.role === 'StoreManager' && storeProducts.ok,
      `meRole=${storeMe.data.role}, products=${storeProducts.status}`
    );

    // ------------------------------------------------------------------
    // SCENARIO 4: Admin Portal — SuperAdmin (superadmin@gymsync.com) + 2FA
    // ------------------------------------------------------------------
    const saLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'superadmin@gymsync.com', password: 'SuperAdmin@123', portal: 'admin' },
    });
    record('4a. SuperAdmin login triggers 2FA OTP', saLogin.ok && saLogin.data.requiresOtp === true, `status=${saLogin.status}`);

    const saDoc = await SuperAdmin.findOne({ email: 'superadmin@gymsync.com' });
    const saOtp = '112233';
    saDoc.otpCode = crypto.createHash('sha256').update(saOtp).digest('hex');
    saDoc.otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await saDoc.save();

    const saVerify = await api('/api/auth/verify-login-otp', {
      method: 'POST',
      body: { email: 'superadmin@gymsync.com', otp: saOtp, tempToken: saLogin.data.tempToken },
    });
    const saToken = saVerify.data.token;
    const saStats = await api('/api/admin/stats', { token: saToken });
    const saUsers = await api('/api/admin/users', { token: saToken });
    const saManagers = await api('/api/admin/store-managers', { token: saToken });
    record(
      '4b. SuperAdmin 2FA & Admin Portal endpoints (stats, users, store-managers)',
      saVerify.ok && saStats.ok && saUsers.ok && saManagers.ok,
      `stats=${saStats.status}, users=${saUsers.status}, managers=${saManagers.status}`
    );

    // ------------------------------------------------------------------
    // SCENARIO 5: Admin Portal — Admin (admin@gymsync.com) + 2FA
    // ------------------------------------------------------------------
    const admLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@gymsync.com', password: 'Admin@1234', portal: 'admin' },
    });
    const admDoc = await Admin.findOne({ email: 'admin@gymsync.com' });
    const admOtp = '445566';
    admDoc.otpCode = crypto.createHash('sha256').update(admOtp).digest('hex');
    admDoc.otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await admDoc.save();

    const admVerify = await api('/api/auth/verify-login-otp', {
      method: 'POST',
      body: { email: 'admin@gymsync.com', otp: admOtp, tempToken: admLogin.data.tempToken },
    });
    const admStats = await api('/api/admin/stats', { token: admVerify.data.token });
    record(
      '5. Admin 2FA & Admin stats',
      admVerify.ok && admStats.ok && admVerify.data.role === 'Admin',
      `stats=${admStats.status}`
    );

    // ------------------------------------------------------------------
    // SCENARIO 6: Admin Portal — ComplaintModerator (moderator@gymsync.com)
    // ------------------------------------------------------------------
    const modLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'moderator@gymsync.com', password: 'Moderator@123', portal: 'admin' },
    });
    const modStats = await api('/api/admin/stats', { token: modLogin.data.token });
    const modComplaints = await api('/api/complaints', { token: modLogin.data.token });
    record(
      '6. ComplaintModerator login & moderation endpoints',
      modLogin.ok && modStats.ok && modStats.data.isModeratorView === true && modComplaints.ok,
      `stats=${modStats.status}, complaints=${modComplaints.status}`
    );

    // ------------------------------------------------------------------
    // SCENARIO 7: GymTrainer & FitnessInstructor isolated collections
    // ------------------------------------------------------------------
    await GymTrainer.create({
      name: `DailyTrainer_${Date.now()}`,
      email: tempTrainerEmail,
      password: testPass,
      role: 'GymTrainer',
      isEmailVerified: true,
    });
    await FitnessInstructor.create({
      name: `DailyInstructor_${Date.now()}`,
      email: tempInstructorEmail,
      password: testPass,
      role: 'FitnessInstructor',
      isEmailVerified: true,
    });

    const trLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: tempTrainerEmail, password: testPass },
    });
    const trMe = await api('/api/auth/me', { token: trLogin.data.token });
    const trWorkspace = await api('/api/gym-owner/trainer-workspace', { token: trLogin.data.token });

    const fiLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: tempInstructorEmail, password: testPass, portal: 'admin' },
    });
    const fiMe = await api('/api/auth/me', { token: fiLogin.data.token });
    const fiPlans = await api('/api/plans/programs/search', { token: fiLogin.data.token });
    const fiRequests = await api('/api/instructor-requests', { token: fiLogin.data.token });

    record(
      '7. GymTrainer & FitnessInstructor login & endpoints',
      trLogin.ok && trMe.data.role === 'GymTrainer' && trWorkspace.ok && fiLogin.ok && fiMe.data.role === 'FitnessInstructor' && fiPlans.ok && fiRequests.ok,
      `trainer=${trMe.data.role} (workspace=${trWorkspace.status}), instructor=${fiMe.data.role} (plans=${fiPlans.status}, requests=${fiRequests.status})`
    );
  } finally {
    // Cleanup temporary test accounts only
    await User.deleteMany({ email: testEmail });
    await GymOwner.deleteMany({ email: testEmail });
    await PendingSignup.deleteMany({ email: testEmail });
    await GymTrainer.deleteMany({ email: tempTrainerEmail });
    await FitnessInstructor.deleteMany({ email: tempInstructorEmail });
    await mongoose.disconnect();
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\nSummary: ${results.length - failed.length}/${results.length} scenarios passed.`);
  process.exit(failed.length > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
