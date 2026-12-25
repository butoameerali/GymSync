import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import connectDB from '../config/db.js';
import PendingSignup from '../models/PendingSignup.js';
import RateLimit from '../models/RateLimit.js';
import Gym from '../models/Gym.js';
import Post from '../models/Post.js';
import Complaint from '../models/Complaint.js';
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
const findings = [];

function logResult(bot, check, ok, detail = '') {
  findings.push({ bot, check, ok, detail });
  console.log(`${ok ? '✅' : '❌'} [${bot}] ${check}${detail ? ` — ${detail}` : ''}`);
}

async function api(url, { method = 'GET', body = null, token = null } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE_URL}${url}`, {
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

  const ts = Date.now();
  const bot1Email = `bot1.hamza.${ts}@gmail.com`;
  const bot2Email = `bot2.ali.${ts}@gmail.com`;
  const bot3TrainerEmail = `bot3.trainer.${ts}@gymsync.com`;
  const pass = 'RealLife@123';
  const createdIds = { gyms: [], posts: [], complaints: [] };

  try {
    // =========================================================================
    // BOT 1: Impatient / Forgetful New User
    // =========================================================================
    const badName = await api('/api/auth/register', {
      method: 'POST',
      body: { name: 'AI Trainer', email: bot1Email, password: pass, role: 'User' },
    });
    logResult('Bot1-Hamza', 'Reserved name "AI Trainer" rejected', badName.status === 400, `status=${badName.status}`);

    const weakPass = await api('/api/auth/register', {
      method: 'POST',
      body: { name: `Hamza_${ts}`, email: bot1Email, password: '123', role: 'User' },
    });
    logResult('Bot1-Hamza', 'Weak password rejected', weakPass.status === 400, `status=${weakPass.status}`);

    const privReg = await api('/api/auth/register', {
      method: 'POST',
      body: { name: `Hamza_${ts}`, email: bot1Email, password: pass, role: 'SuperAdmin' },
    });
    logResult('Bot1-Hamza', 'Self-registration as SuperAdmin blocked', privReg.status === 403, `status=${privReg.status}`);

    // Valid signup
    await api('/api/auth/register', {
      method: 'POST',
      body: { name: `Hamza_${ts}`, email: bot1Email, password: pass, role: 'User' },
    });

    // Resend immediately -> should hit 60s cooldown
    const earlyResend = await api('/api/auth/resend-signup-otp', {
      method: 'POST',
      body: { email: bot1Email, role: 'User' },
    });
    logResult('Bot1-Hamza', 'Immediate OTP resend blocked by 60s cooldown', earlyResend.status === 429, `status=${earlyResend.status}`);

    // Wrong OTP attempt 1
    const pending1 = await PendingSignup.findOne({ email: bot1Email, role: 'User' });
    pending1.otpCode = hashToken('111111');
    await pending1.save();

    const wrongOtp = await api('/api/auth/verify-signup-otp', {
      method: 'POST',
      body: { email: bot1Email, otp: '999999', role: 'User' },
    });
    logResult('Bot1-Hamza', 'Wrong OTP gives remaining attempts', wrongOtp.status === 400 && wrongOtp.data.attemptsRemaining === 2, `status=${wrongOtp.status}`);

    // Right OTP
    const goodOtp = await api('/api/auth/verify-signup-otp', {
      method: 'POST',
      body: { email: bot1Email, otp: '111111', role: 'User' },
    });
    const hamzaToken = goodOtp.data.token;
    logResult('Bot1-Hamza', 'Account created after valid OTP', goodOtp.status === 201 && Boolean(hamzaToken));

    // Role boundary check: User tries Admin & GymOwner routes
    const userHitsAdmin = await api('/api/admin/stats', { token: hamzaToken });
    const userHitsOwner = await api('/api/gym-owner/members', { token: hamzaToken });
    logResult('Bot1-Hamza', 'User blocked from Admin & GymOwner routes', userHitsAdmin.status === 403 && userHitsOwner.status === 403, `admin=${userHitsAdmin.status}, owner=${userHitsOwner.status}`);

    // Forgot Password -> Verify OTP -> Reset Password -> Login with new password
    await api('/api/auth/forgot-password', { method: 'POST', body: { email: bot1Email } });
    const hamzaDoc = await User.findOne({ email: bot1Email });
    hamzaDoc.otpCode = crypto.createHash('sha256').update('222222').digest('hex');
    hamzaDoc.otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await hamzaDoc.save();

    const fpVerify = await api('/api/auth/verify-otp', { method: 'POST', body: { email: bot1Email, otp: '222222' } });
    const fpReset = await api('/api/auth/reset-password', {
      method: 'POST',
      body: { email: bot1Email, resetToken: fpVerify.data.resetToken, newPassword: 'NewRealPass@123' },
    });
    const loginNewPass = await api('/api/auth/login', {
      method: 'POST',
      body: { email: bot1Email, password: 'NewRealPass@123' },
    });
    logResult('Bot1-Hamza', 'Forgot Password -> Reset -> Login with new password', fpVerify.ok && fpReset.ok && loginNewPass.ok, `login=${loginNewPass.status}`);

    // =========================================================================
    // BOT 2: Multi-Role Hustler (Same Gmail for User + GymOwner) + Cross-Collection Posts/Chat
    // =========================================================================
    await api('/api/auth/register', { method: 'POST', body: { name: `AliUser_${ts}`, email: bot2Email, password: pass, role: 'User' } });
    const p2u = await PendingSignup.findOne({ email: bot2Email, role: 'User' });
    p2u.otpCode = hashToken('333333');
    await p2u.save();
    const aliUserRes = await api('/api/auth/verify-signup-otp', { method: 'POST', body: { email: bot2Email, otp: '333333', role: 'User' } });
    const aliUserToken = aliUserRes.data.token;

    await api('/api/auth/register', { method: 'POST', body: { name: `AliOwner_${ts}`, email: bot2Email, password: pass, role: 'GymOwner' } });
    const p2o = await PendingSignup.findOne({ email: bot2Email, role: 'GymOwner' });
    p2o.otpCode = hashToken('444444');
    await p2o.save();
    const aliOwnerRes = await api('/api/auth/verify-signup-otp', { method: 'POST', body: { email: bot2Email, otp: '444444', role: 'GymOwner' } });
    const aliOwnerToken = aliOwnerRes.data.token;

    // GymOwner creates a post -> check if GET /api/posts returns author info properly!
    const ownerPost = await api('/api/posts', {
      method: 'POST',
      token: aliOwnerToken,
      body: { content: `GymOwner announcement ${ts}` },
    });
    if (ownerPost.data?._id) createdIds.posts.push(ownerPost.data._id);

    const allPosts = await api('/api/posts', { token: aliUserToken });
    const foundOwnerPost = Array.isArray(allPosts.data)
      ? allPosts.data.find((p) => String(p._id) === String(ownerPost.data?._id))
      : null;
    logResult(
      'Bot2-Ali',
      'GymOwner post appears in feed with author details',
      ownerPost.ok && Boolean(foundOwnerPost) && Boolean(foundOwnerPost?.authorName || foundOwnerPost?.author?.name),
      `postStatus=${ownerPost.status}, author=${foundOwnerPost?.author?.name || foundOwnerPost?.authorName || 'MISSING'}`
    );

    // Search users across panels (User searches for GymOwner via /api/search)
    const searchOwner = await api(`/api/search?q=AliOwner_${ts}`, { token: aliUserToken });
    const searchUsers = searchOwner.data?.results?.users || searchOwner.data?.users || [];
    logResult(
      'Bot2-Ali',
      'Global search finds GymOwner across isolated collections',
      searchOwner.ok && Array.isArray(searchUsers) && searchUsers.some((u) => u.name === `AliOwner_${ts}`),
      `status=${searchOwner.status}, count=${Array.isArray(searchUsers) ? searchUsers.length : 0}`
    );

    // 1-on-1 Chat across isolated collections (User -> GymOwner)
    const chatRes = await api('/api/chat', {
      method: 'POST',
      token: aliUserToken,
      body: { receiver: `AliOwner_${ts}`, text: `Hello GymOwner ${ts}` },
    });
    logResult(
      'Bot2-Ali',
      '1-on-1 chat from User to GymOwner across isolated collections',
      chatRes.ok,
      `status=${chatRes.status}`
    );

    // Forgot Password on shared email updates BOTH User and GymOwner passwords!
    await api('/api/auth/forgot-password', { method: 'POST', body: { email: bot2Email } });
    const sharedOtpHash = crypto.createHash('sha256').update('555666').digest('hex');
    const sharedExp = new Date(Date.now() + 10 * 60 * 1000);
    await User.updateOne({ email: bot2Email }, { $set: { otpCode: sharedOtpHash, otpExpiresAt: sharedExp } });
    await GymOwner.updateOne({ email: bot2Email }, { $set: { otpCode: sharedOtpHash, otpExpiresAt: sharedExp } });

    const aliFpVerify = await api('/api/auth/verify-otp', { method: 'POST', body: { email: bot2Email, otp: '555666' } });
    const aliFpReset = await api('/api/auth/reset-password', {
      method: 'POST',
      body: { email: bot2Email, resetToken: aliFpVerify.data.resetToken, newPassword: 'SharedNewPass@123' },
    });
    const aliUserNewLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: bot2Email, password: 'SharedNewPass@123', role: 'User' },
    });
    const aliOwnerNewLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: bot2Email, password: 'SharedNewPass@123', role: 'GymOwner' },
    });
    logResult(
      'Bot2-Ali',
      'Forgot Password updates BOTH User & GymOwner accounts on same email',
      aliFpVerify.ok && aliFpReset.ok && aliUserNewLogin.ok && aliOwnerNewLogin.ok,
      `userLogin=${aliUserNewLogin.status}, ownerLogin=${aliOwnerNewLogin.status}`
    );

    // =========================================================================
    // BOT 3: GymOwner creates Gym branch -> Admin approves -> GymOwner adds Trainer
    // =========================================================================
    const gymCreate = await api('/api/gym-verification/branch/draft', {
      method: 'POST',
      token: aliOwnerToken,
      body: {
        name: `Bot3 Gym ${ts}`,
        branchName: 'Main Branch',
        location: 'Gulberg, Lahore',
        address: 'Gulberg III, Lahore',
        city: 'Lahore',
        monthlyFee: 5000,
        yearlyFee: 50000,
        description: 'Real life test gym',
      },
    });
    const createdGymId = gymCreate.data?.gym?._id || gymCreate.data?.branch?._id || gymCreate.data?._id;
    if (createdGymId) createdIds.gyms.push(createdGymId);
    logResult('Bot3-Owner', 'GymOwner creates gym branch draft', gymCreate.ok && Boolean(createdGymId), `status=${gymCreate.status}`);

    // =========================================================================
    // BOT 4: StoreManager + User Store Flow
    // =========================================================================
    const storeLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'store@gymsync.com', password: 'Store@1234' },
    });
    const storeToken = storeLogin.data.token;
    const storeProducts = await api('/api/store/products', { token: storeToken });
    const storeOrders = await api('/api/store/orders', { token: storeToken });
    logResult(
      'Bot4-Store',
      'StoreManager views products & orders',
      storeLogin.ok && storeProducts.ok && storeOrders.ok,
      `products=${storeProducts.status}, orders=${storeOrders.status}`
    );

    // =========================================================================
    // BOT 5: User submits Complaint -> ComplaintModerator handles it
    // =========================================================================
    const complaintRes = await api('/api/complaints', {
      method: 'POST',
      token: aliUserToken,
      body: {
        subject: `Equipment issue ${ts}`,
        description: 'Treadmill belt slipping in cardio zone',
        category: 'Gym Facility',
      },
    });
    if (complaintRes.data?._id) createdIds.complaints.push(complaintRes.data._id);

    const modLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'moderator@gymsync.com', password: 'Moderator@123', portal: 'admin' },
    });
    const modComplaints = await api('/api/complaints', { token: modLogin.data.token });
    logResult(
      'Bot5-Moderator',
      'User submits complaint & ComplaintModerator sees it',
      complaintRes.ok && modLogin.ok && modComplaints.ok,
      `submit=${complaintRes.status}, list=${modComplaints.status}`
    );

    // =========================================================================
    // BOT 6: SuperAdmin / Admin Governance (User list, Ban/Unban across collections, Audit)
    // =========================================================================
    const saLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'superadmin@gymsync.com', password: 'SuperAdmin@123', portal: 'admin' },
    });
    const saDoc = await SuperAdmin.findOne({ email: 'superadmin@gymsync.com' });
    saDoc.otpCode = crypto.createHash('sha256').update('778899').digest('hex');
    saDoc.otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await saDoc.save();
    const saVerify = await api('/api/auth/verify-login-otp', {
      method: 'POST',
      body: { email: 'superadmin@gymsync.com', otp: '778899', tempToken: saLogin.data.tempToken },
    });
    const saToken = saVerify.data.token;

    // SuperAdmin views /api/admin/users -> should include Bot2's GymOwner & User, and NOT include SuperAdmin/Admin
    const adminUsersList = await api('/api/admin/users', { token: saToken });
    const includesAliOwner = Array.isArray(adminUsersList.data) && adminUsersList.data.some((u) => u._id === String(aliOwnerRes.data._id));
    const includesSuperAdmin = Array.isArray(adminUsersList.data) && adminUsersList.data.some((u) => u.role === 'SuperAdmin' || u.role === 'Admin');
    logResult(
      'Bot6-SuperAdmin',
      'Admin users list shows GymOwner/User across collections & isolates Admins',
      adminUsersList.ok && includesAliOwner && !includesSuperAdmin,
      `includesAliOwner=${includesAliOwner}, includesAdmin=${includesSuperAdmin}`
    );

    // SuperAdmin bans & unbans Ali's GymOwner account (in gym_owners collection!)
    const banOwner = await api(`/api/admin/users/${aliOwnerRes.data._id}/ban`, {
      method: 'PUT',
      token: saToken,
      body: { isBanned: true, banReason: 'Bot test ban', adminPassword: 'SuperAdmin@123' },
    });
    const bannedOwnerLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: bot2Email, password: pass, role: 'GymOwner' },
    });
    const unbanOwner = await api(`/api/admin/users/${aliOwnerRes.data._id}/ban`, {
      method: 'PUT',
      token: saToken,
      body: { isBanned: false, adminPassword: 'SuperAdmin@123' },
    });
    logResult(
      'Bot6-SuperAdmin',
      'Ban & Unban GymOwner in isolated gym_owners collection works',
      banOwner.ok && bannedOwnerLogin.status === 403 && unbanOwner.ok,
      `ban=${banOwner.status}, bannedLogin=${bannedOwnerLogin.status}, unban=${unbanOwner.status}`
    );

    // SuperAdmin approves Bot3's gym -> GymOwner adds GymTrainer
    if (createdGymId) {
      const updatedGym = await Gym.findByIdAndUpdate(
        createdGymId,
        { approvalStatus: 'Approved', isVerified: true },
        { new: true }
      );
      const addTrainer = await api('/api/gym-owner/trainers', {
        method: 'POST',
        token: aliOwnerToken,
        body: { name: `TrainerUsman_${ts}`, email: bot3TrainerEmail, password: pass, gymName: updatedGym.name },
      });
      const trainerLogin = await api('/api/auth/login', {
        method: 'POST',
        body: { email: bot3TrainerEmail, password: pass },
      });
      logResult(
        'Bot3-Trainer',
        'GymOwner provisions GymTrainer in gym_trainers & Trainer logs in',
        addTrainer.status === 201 && trainerLogin.ok && trainerLogin.data.role === 'GymTrainer',
        `create=${addTrainer.status}, login=${trainerLogin.status}`
      );
    }
  } finally {
    // Cleanup temporary test data
    await User.deleteMany({ email: { $in: [bot1Email, bot2Email] } });
    await GymOwner.deleteMany({ email: bot2Email });
    await GymTrainer.deleteMany({ email: bot3TrainerEmail });
    await PendingSignup.deleteMany({ email: { $in: [bot1Email, bot2Email] } });
    if (createdIds.gyms.length) await Gym.deleteMany({ _id: { $in: createdIds.gyms } });
    if (createdIds.posts.length) await Post.deleteMany({ _id: { $in: createdIds.posts } });
    if (createdIds.complaints.length) await Complaint.deleteMany({ _id: { $in: createdIds.complaints } });
    await mongoose.disconnect();
  }

  const failed = findings.filter((f) => !f.ok);
  console.log(`\nBot Simulation Summary: ${findings.length - failed.length}/${findings.length} checks passed.`);
  process.exit(failed.length > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('Fatal simulation error:', err);
  process.exit(1);
});
