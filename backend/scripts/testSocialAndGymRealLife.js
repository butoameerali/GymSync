import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import connectDB from '../config/db.js';
import RateLimit from '../models/RateLimit.js';
import Gym from '../models/Gym.js';
import GymPlan from '../models/GymPlan.js';
import Post from '../models/Post.js';
import Suggestion from '../models/Suggestion.js';
import TourRequest from '../models/TourRequest.js';
import Attendance from '../models/Attendance.js';
import Message from '../models/Message.js';
import { User, GymOwner, GymTrainer } from '../models/PanelAccounts.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const BASE_URL = 'http://localhost:5000';
const results = [];

function check(area, label, ok, detail = '') {
  results.push({ area, label, ok, detail });
  console.log(`${ok ? '✅' : '❌'} [${area}] ${label}${detail ? ` — ${detail}` : ''}`);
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
  const pass = 'SocialGym@123';
  const uAEmail = `sg.ua.${ts}@gmail.com`;
  const uBEmail = `sg.ub.${ts}@gmail.com`;
  const uCEmail = `sg.uc.${ts}@gmail.com`;
  const ownerEmail = `sg.owner.${ts}@gmail.com`;
  const trainerEmail = `sg.trainer.${ts}@gymsync.com`;

  const uAName = `SG_UserA_${ts}`;
  const uBName = `SG_UserB_${ts}`;
  const uCName = `SG_PrivateC_${ts}`;
  const ownerName = `SG_Owner_${ts}`;
  const trainerName = `SG_Trainer_${ts}`;

  const cleanup = { gyms: [], plans: [], posts: [], suggestions: [] };

  try {
    const uA = await User.create({ name: uAName, email: uAEmail, password: pass, role: 'User', isEmailVerified: true });
    const uB = await User.create({ name: uBName, email: uBEmail, password: pass, role: 'User', isEmailVerified: true });
    const uC = await User.create({
      name: uCName,
      email: uCEmail,
      password: pass,
      role: 'User',
      isEmailVerified: true,
      privacySettings: { isProfilePublic: false, showHealthBio: false, showActivityHistory: false },
    });
    const owner = await GymOwner.create({ name: ownerName, email: ownerEmail, password: pass, role: 'GymOwner', isEmailVerified: true });

    const [lA, lB, lC, lOwner] = await Promise.all([
      api('/api/auth/login', { method: 'POST', body: { email: uAEmail, password: pass } }),
      api('/api/auth/login', { method: 'POST', body: { email: uBEmail, password: pass } }),
      api('/api/auth/login', { method: 'POST', body: { email: uCEmail, password: pass } }),
      api('/api/auth/login', { method: 'POST', body: { email: ownerEmail, password: pass } }),
    ]);

    const tA = lA.data.token;
    const tB = lB.data.token;
    const tC = lC.data.token;
    const tOwner = lOwner.data.token;

    // -------------------------------------------------------------------------
    // 1. SOCIAL: Friend Request -> Accept -> Profile Privacy -> Follow GymOwner
    // -------------------------------------------------------------------------
    const freq = await api('/api/users/request', {
      method: 'POST',
      token: tA,
      body: { receiverName: uBName },
    });
    const faccept = await api('/api/users/accept', {
      method: 'POST',
      token: tB,
      body: { senderName: uAName },
    });
    check('Social-Friends', 'UserA sends friend request & UserB accepts', freq.ok && faccept.ok, `req=${freq.status}, acc=${faccept.status}`);

    // Follow GymOwner across isolated collections (User -> GymOwner)
    const followOwner = await api('/api/users/follow', {
      method: 'POST',
      token: tA,
      body: { targetName: ownerName },
    });
    const viewOwnerProfile = await api(`/api/users/${encodeURIComponent(ownerName)}`, { token: tA });
    check(
      'Social-Follow',
      'UserA follows GymOwner & views GymOwner profile across collections',
      followOwner.ok && viewOwnerProfile.ok && viewOwnerProfile.data?.role === 'GymOwner',
      `follow=${followOwner.status}, profile=${viewOwnerProfile.status}`
    );

    // Private profile check (UserA views private UserC)
    const viewPrivateC = await api(`/api/users/${encodeURIComponent(uCName)}`, { token: tA });
    check(
      'Social-Privacy',
      'Private profile hides sensitive bioData from non-friends',
      viewPrivateC.ok && !viewPrivateC.data?.bioData,
      `status=${viewPrivateC.status}, hasBioData=${!!viewPrivateC.data?.bioData}`
    );

    // -------------------------------------------------------------------------
    // 2. SOCIAL: Posts, Likes, Comments, Replies, Ownership Delete Protection
    // -------------------------------------------------------------------------
    const postRes = await api('/api/posts', {
      method: 'POST',
      token: tA,
      body: { content: `Morning 5k run & deadlifts ${ts}`, postType: 'workout' },
    });
    const postId = postRes.data?._id;
    if (postId) cleanup.posts.push(postId);

    const likeRes = await api(`/api/posts/${postId}/like`, { method: 'PUT', token: tB });
    const commentRes = await api(`/api/posts/${postId}/comment`, { method: 'POST', token: tB, body: { text: 'Solid work!' } });
    const commentsArr = commentRes.data?.post?.comments || commentRes.data?.comments || (Array.isArray(commentRes.data) ? commentRes.data : []);
    const commentId = commentsArr[0]?._id || commentRes.data?._id;
    const replyRes = commentId
      ? await api(`/api/posts/${postId}/comments/${commentId}/reply`, { method: 'POST', token: tA, body: { text: 'Thanks bro!' } })
      : { ok: false, status: 0 };

    // Non-owner (UserB) tries to delete UserA's post -> MUST be 403!
    const badDelete = await api(`/api/posts/${postId}`, { method: 'DELETE', token: tB });
    check(
      'Social-Posts',
      'Post -> Like -> Comment -> Reply & non-owner delete blocked (403)',
      postRes.ok && likeRes.ok && commentRes.ok && replyRes.ok && badDelete.status === 403,
      `post=${postRes.status}, like=${likeRes.status}, comment=${commentRes.status}, reply=${replyRes.status}, nonOwnerDel=${badDelete.status}`
    );

    // -------------------------------------------------------------------------
    // 3. GYM: Discovery, Filters, Tour, Review, Plan, Trainer Attendance, Suggestion
    // -------------------------------------------------------------------------
    const draft = await api('/api/gym-verification/branch/draft', {
      method: 'POST',
      token: tOwner,
      body: {
        name: `SocialGym_${ts}`,
        branchName: 'Clifton',
        location: 'Clifton Karachi',
        address: 'Block 4, Clifton, Karachi',
        city: 'Karachi',
        monthlyFee: 7500,
        yearlyFee: 75000,
        description: 'Full strength & conditioning club',
      },
    });
    const gymId = draft.data?.branch?._id || draft.data?.gym?._id || draft.data?._id;
    if (gymId) cleanup.gyms.push(gymId);

    const gymDoc = await Gym.findByIdAndUpdate(
      gymId,
      { approvalStatus: 'Approved', isVerified: true, isOnline: true, subscriptionPaid: true, femaleFriendly: true, trainerIncluded: true },
      { returnDocument: 'after' }
    );

    const filterGyms = await api('/api/gyms?city=Karachi&femaleFriendly=true', { token: tA });
    const gymList = Array.isArray(filterGyms.data) ? filterGyms.data : (filterGyms.data?.gyms || []);
    const foundGym = gymList.some((g) => String(g._id) === String(gymId));

    const tourReq = await api(`/api/gyms/${gymId}/tour-request`, {
      method: 'POST',
      token: tA,
      body: { tourDate: new Date(Date.now() + 86400000).toISOString(), timeSlot: '05:00 PM - 06:00 PM', notes: 'Checking squat racks' },
    });
    const myTours = await api('/api/gyms/my-tour-requests', { token: tA });

    const reviewRes = await api(`/api/gyms/${gymId}/reviews`, {
      method: 'POST',
      token: tA,
      body: { rating: 5, comment: 'Clean equipment and great trainers!' },
    });
    check(
      'Gym-Discovery',
      'Filtered gym search, tour booking, my-tours & gym review',
      filterGyms.ok && foundGym && tourReq.ok && myTours.ok && reviewRes.ok,
      `found=${foundGym}, tour=${tourReq.status}, myTours=${myTours.status}, review=${reviewRes.status}`
    );

    // Subscribe UserA to gym -> Owner creates plan -> Trainer checks in/out -> User views YourGym data
    await User.findByIdAndUpdate(uA._id, { subscribedGymName: gymDoc.name, isSubscribed: true });
    const planRes = await api('/api/gym-owner/plans', {
      method: 'POST',
      token: tOwner,
      body: { gymId: String(gymId), memberName: uAName, planType: 'Workout', title: 'Push Pull Legs', description: '6-day split' },
    });
    if (planRes.data?._id) cleanup.plans.push(planRes.data._id);

    const addTrainer = await api('/api/gym-owner/trainers', {
      method: 'POST',
      token: tOwner,
      body: { name: trainerName, email: trainerEmail, password: pass, gymName: gymDoc.name },
    });
    const lTrainer = await api('/api/auth/login', { method: 'POST', body: { email: trainerEmail, password: pass } });
    const tTrainer = lTrainer.data.token;

    const checkIn = await api('/api/gym-owner/attendance/check-in', {
      method: 'POST',
      token: tTrainer,
      body: { memberId: String(uA._id), memberName: uAName, gymName: gymDoc.name },
    });
    const myGymData = await api(`/api/gyms/my-gym-data/${encodeURIComponent(uAName)}`, { token: tA });
    const ownerSugs = await api('/api/suggestions', { token: tA });

    check(
      'Gym-MemberFlow',
      'Gym plan, Trainer check-in, YourGym data & suggestions feed',
      planRes.ok && addTrainer.ok && checkIn.ok && myGymData.ok && ownerSugs.ok,
      `plan=${planRes.status}, checkIn=${checkIn.status}, myGymData=${myGymData.status}, sugs=${ownerSugs.status}`
    );

    // -------------------------------------------------------------------------
    // 4. SOCIAL CHAT: Read receipts & unread count
    // -------------------------------------------------------------------------
    const chatSend = await api('/api/chat', { method: 'POST', token: tA, body: { receiver: uBName, text: 'Bro gym at 7?' } });
    const unreadB = await api('/api/chat/unread-count', { token: tB });
    const markReadB = await api(`/api/chat/read/${encodeURIComponent(uAName)}`, { method: 'PATCH', token: tB });
    check(
      'Social-Chat',
      'UserA -> UserB message, unread count & mark read',
      chatSend.ok && unreadB.ok && markReadB.ok,
      `send=${chatSend.status}, unread=${unreadB.status}, read=${markReadB.status}`
    );
  } finally {
    await User.deleteMany({ email: { $in: [uAEmail, uBEmail, uCEmail] } });
    await GymOwner.deleteMany({ email: ownerEmail });
    await GymTrainer.deleteMany({ email: trainerEmail });
    if (cleanup.gyms.length) await Gym.deleteMany({ _id: { $in: cleanup.gyms } });
    if (cleanup.plans.length) await GymPlan.deleteMany({ _id: { $in: cleanup.plans } });
    if (cleanup.posts.length) await Post.deleteMany({ _id: { $in: cleanup.posts } });
    if (cleanup.suggestions.length) await Suggestion.deleteMany({ _id: { $in: cleanup.suggestions } });
    await TourRequest.deleteMany({ userName: uAName });
    await Attendance.deleteMany({ memberName: uAName });
    await Message.deleteMany({ $or: [{ sender: uAName }, { receiver: uAName }] });
    await mongoose.disconnect();
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\nSocial & Gym Summary: ${results.length - failed.length}/${results.length} scenarios passed.`);
  process.exit(failed.length > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
