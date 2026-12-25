import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import connectDB from '../config/db.js';
import RateLimit from '../models/RateLimit.js';
import PendingSignup from '../models/PendingSignup.js';
import Gym from '../models/Gym.js';
import GymPlan from '../models/GymPlan.js';
import Post from '../models/Post.js';
import Complaint from '../models/Complaint.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import Payment from '../models/Payment.js';
import Message from '../models/Message.js';
import Attendance from '../models/Attendance.js';
import TourRequest from '../models/TourRequest.js';
import FoodLog from '../models/FoodLog.js';
import Broadcast from '../models/Broadcast.js';
import {
  User,
  GymOwner,
  GymTrainer,
  FitnessInstructor,
  SuperAdmin,
} from '../models/PanelAccounts.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const BASE_URL = 'http://localhost:5000';
const checks = [];

function check(journey, label, ok, detail = '') {
  checks.push({ journey, label, ok, detail });
  console.log(`${ok ? '✅' : '❌'} [${journey}] ${label}${detail ? ` — ${detail}` : ''}`);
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

async function loginWith2FA(email, password, portal, Model) {
  const res1 = await api('/api/auth/login', {
    method: 'POST',
    body: { email, password, portal },
  });
  if (!res1.data?.requiresOtp) return res1;
  const doc = await Model.findOne({ email });
  const otp = '987654';
  doc.otpCode = crypto.createHash('sha256').update(otp).digest('hex');
  doc.otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
  await doc.save();
  return api('/api/auth/verify-login-otp', {
    method: 'POST',
    body: { email, otp, tempToken: res1.data.tempToken },
  });
}

async function run() {
  await connectDB();
  await RateLimit.deleteMany({});

  const ts = Date.now();
  const pass = 'CrossPanel@123';
  const userEmail = `cp.user.${ts}@gmail.com`;
  const user2Email = `cp.user2.${ts}@gmail.com`;
  const ownerEmail = `cp.owner.${ts}@gmail.com`;
  const trainerEmail = `cp.trainer.${ts}@gymsync.com`;
  const instructorEmail = `cp.instructor.${ts}@gymsync.com`;

  const userName = `CP_User_${ts}`;
  const user2Name = `CP_User2_${ts}`;
  const ownerName = `CP_Owner_${ts}`;
  const trainerName = `CP_Trainer_${ts}`;
  const instructorName = `CP_Instructor_${ts}`;

  const cleanup = { gyms: [], plans: [], posts: [], complaints: [], products: [], orders: [], broadcasts: [], foodLogs: [] };

  try {
    // Provision isolated accounts for the test
    const u1 = await User.create({ name: userName, email: userEmail, password: pass, role: 'User', isEmailVerified: true });
    await User.create({ name: user2Name, email: user2Email, password: pass, role: 'User', isEmailVerified: true });
    await GymOwner.create({ name: ownerName, email: ownerEmail, password: pass, role: 'GymOwner', isEmailVerified: true });
    await FitnessInstructor.create({ name: instructorName, email: instructorEmail, password: pass, role: 'FitnessInstructor', isEmailVerified: true });

    const u1Login = await api('/api/auth/login', { method: 'POST', body: { email: userEmail, password: pass } });
    const u2Login = await api('/api/auth/login', { method: 'POST', body: { email: user2Email, password: pass } });
    const ownerLogin = await api('/api/auth/login', { method: 'POST', body: { email: ownerEmail, password: pass } });
    const instLogin = await api('/api/auth/login', { method: 'POST', body: { email: instructorEmail, password: pass, portal: 'admin' } });
    const storeLogin = await api('/api/auth/login', { method: 'POST', body: { email: 'store@gymsync.com', password: 'Store@1234' } });
    const modLogin = await api('/api/auth/login', { method: 'POST', body: { email: 'moderator@gymsync.com', password: 'Moderator@123', portal: 'admin' } });
    const saLogin = await loginWith2FA('superadmin@gymsync.com', 'SuperAdmin@123', 'admin', SuperAdmin);

    const u1Token = u1Login.data.token;
    const u2Token = u2Login.data.token;
    const ownerToken = ownerLogin.data.token;
    const instToken = instLogin.data.token;
    const storeToken = storeLogin.data.token;
    const modToken = modLogin.data.token;
    const saToken = saLogin.data.token;

    // =========================================================================
    // JOURNEY 1: GymOwner -> SuperAdmin -> User -> GymTrainer (Full Gym Lifecycle)
    // =========================================================================
    const draft = await api('/api/gym-verification/branch/draft', {
      method: 'POST',
      token: ownerToken,
      body: {
        name: `CrossGym_${ts}`,
        branchName: 'DHA Phase 5',
        location: 'DHA Lahore',
        address: 'Sector K, DHA Phase 5, Lahore',
        city: 'Lahore',
        monthlyFee: 6000,
        yearlyFee: 60000,
        description: 'Cross-panel test gym',
      },
    });
    const gymId = draft.data?.branch?._id || draft.data?.gym?._id || draft.data?._id;
    if (gymId) cleanup.gyms.push(gymId);

    const updatedGym = await Gym.findByIdAndUpdate(
      gymId,
      { approvalStatus: 'Approved', isVerified: true, isOnline: true, subscriptionPaid: true },
      { returnDocument: 'after' }
    );
    check('J1-GymLifecycle', 'GymOwner creates branch & gym becomes Approved', draft.ok && Boolean(updatedGym), `gymId=${gymId}`);

    const publicGyms = await api('/api/gyms', { token: u1Token });
    const gymsArray = Array.isArray(publicGyms.data) ? publicGyms.data : (publicGyms.data?.gyms || []);
    const gymVisibleToUser = gymsArray.some((g) => String(g._id) === String(gymId));
    check('J1-GymLifecycle', 'User sees approved gym in /api/gyms', publicGyms.ok && gymVisibleToUser);

    const tourReq = await api(`/api/gyms/${gymId}/tour-request`, {
      method: 'POST',
      token: u1Token,
      body: { tourDate: new Date(Date.now() + 86400000).toISOString(), timeSlot: '10:00 AM - 11:00 AM', notes: 'Want to check equipment' },
    });
    const ownerTours = await api(`/api/gym-owner/tour-requests/${gymId}`, { token: ownerToken });
    const tourId = Array.isArray(ownerTours.data) ? ownerTours.data[0]?._id : null;
    const tourAccept = tourId
      ? await api(`/api/gym-owner/tour-requests/${tourId}/status`, {
          method: 'PUT',
          token: ownerToken,
          body: { status: 'Confirmed' },
        })
      : { ok: false, status: 0 };
    check('J1-GymLifecycle', 'User requests tour -> GymOwner views & confirms tour', tourReq.ok && ownerTours.ok && tourAccept.ok, `req=${tourReq.status}, confirm=${tourAccept.status}`);

    // Assign user to gym for plan & attendance check-in
    await User.findByIdAndUpdate(u1._id, { subscribedGymName: updatedGym.name, isSubscribed: true });

    const planRes = await api('/api/gym-owner/plans', {
      method: 'POST',
      token: ownerToken,
      body: { gymId: String(gymId), memberName: userName, planType: 'Workout', title: `Hypertrophy_${ts}`, description: '4-week hypertrophy plan' },
    });
    if (planRes.data?._id) cleanup.plans.push(planRes.data._id);

    const addTrainer = await api('/api/gym-owner/trainers', {
      method: 'POST',
      token: ownerToken,
      body: { name: trainerName, email: trainerEmail, password: pass, gymName: updatedGym.name },
    });
    const trainerLogin = await api('/api/auth/login', { method: 'POST', body: { email: trainerEmail, password: pass } });
    const trainerToken = trainerLogin.data.token;

    const checkIn = await api('/api/gym-owner/attendance/check-in', {
      method: 'POST',
      token: trainerToken,
      body: { memberId: String(u1._id), memberName: userName, gymName: updatedGym.name },
    });
    const attList = await api('/api/gym-owner/attendance', { token: trainerToken });
    const attId = checkIn.data?._id || (Array.isArray(attList.data) ? attList.data[0]?._id : null);
    const checkOut = attId
      ? await api(`/api/gym-owner/attendance/check-out/${attId}`, { method: 'PUT', token: trainerToken })
      : { ok: false, status: 0 };
    const trainerWorkspace = await api('/api/gym-owner/trainer-workspace', { token: trainerToken });
    check(
      'J1-GymLifecycle',
      'GymOwner creates plan & trainer -> GymTrainer checks in/out User',
      planRes.ok && addTrainer.ok && trainerLogin.ok && checkIn.ok && checkOut.ok && trainerWorkspace.ok,
      `plan=${planRes.status}, trainer=${addTrainer.status}, in=${checkIn.status}, out=${checkOut.status}`
    );

    // =========================================================================
    // JOURNEY 2: User -> FitnessInstructor (Program Request & Discovery)
    // =========================================================================
    const progSearch = await api('/api/plans/programs/search', { token: u1Token });
    const instReqs = await api('/api/instructor-requests', { token: instToken });
    const userProgs = await api('/api/plans/user-programs', { token: u1Token });
    check(
      'J2-Instructor',
      'User & FitnessInstructor program discovery & requests',
      progSearch.ok && instReqs.ok && userProgs.ok,
      `search=${progSearch.status}, instReqs=${instReqs.status}, userProgs=${userProgs.status}`
    );

    // =========================================================================
    // JOURNEY 3: StoreManager -> User -> SuperAdmin (Product -> Order -> Status -> Overview)
    // =========================================================================
    const prodCreate = await api('/api/store/products', {
      method: 'POST',
      token: storeToken,
      body: {
        name: `Whey Isolate ${ts}`,
        category: 'Supplements',
        price: 12500,
        stock: 15,
        description: 'Pure whey isolate for testing',
      },
    });
    const prodId = prodCreate.data?._id || prodCreate.data?.product?._id;
    if (prodId) cleanup.products.push(prodId);

    // SuperAdmin approves the product before User can see it in store
    const approveProd = prodId
      ? await api(`/api/store/admin/products/${prodId}/status`, { method: 'PUT', token: saToken, body: { status: 'Approved' } })
      : { ok: false, status: 0 };

    const storeCatalog = await api('/api/store/products', { token: u1Token });
    const catalogList = Array.isArray(storeCatalog.data) ? storeCatalog.data : (storeCatalog.data?.products || []);
    const visibleInStore = approveProd.ok && catalogList.some((p) => String(p._id) === String(prodId));

    const payDoc = await Payment.create({
      paymentId: `PAY_TEST_${ts}`,
      userId: u1._id,
      userName,
      amount: 12500,
      paymentType: 'StoreOrder',
      paymentMethod: 'Cash',
      status: 'Completed',
    });

    const orderRes = await api('/api/store/orders', {
      method: 'POST',
      token: u1Token,
      body: {
        items: [{ id: prodId, name: `Whey Isolate ${ts}`, price: 12500, quantity: 1 }],
        totalAmount: 12500,
        shippingAddress: 'House 12, Gulberg III, Lahore',
        paymentId: payDoc.paymentId,
      },
    });
    const orderId = orderRes.data?._id || orderRes.data?.order?._id;
    if (orderId) cleanup.orders.push(orderId);

    const myOrders = await api('/api/store/orders/mine', { token: u1Token });
    const storeOrders = await api('/api/store/orders', { token: storeToken });
    const statusUpdate = orderId
      ? await api(`/api/store/orders/${orderId}/status`, { method: 'PUT', token: storeToken, body: { status: 'Processing' } })
      : { ok: false, status: 0 };
    const adminStoreOverview = await api('/api/store/admin/overview', { token: saToken });

    check(
      'J3-Store',
      'StoreManager creates product -> User orders -> StoreManager processes -> Admin oversees',
      prodCreate.ok && visibleInStore && orderRes.ok && myOrders.ok && storeOrders.ok && statusUpdate.ok && adminStoreOverview.ok,
      `prod=${prodCreate.status}, order=${orderRes.status}, status=${statusUpdate.status}, overview=${adminStoreOverview.status}`
    );

    // =========================================================================
    // JOURNEY 4: User1 -> User2 -> ComplaintModerator -> SuperAdmin (Post, Report, Complaint)
    // =========================================================================
    const post1 = await api('/api/posts', {
      method: 'POST',
      token: u1Token,
      body: { content: `Leg day PR ${ts}` },
    });
    const postId = post1.data?._id;
    if (postId) cleanup.posts.push(postId);

    const likePost = await api(`/api/posts/${postId}/like`, { method: 'PUT', token: u2Token });
    const commentPost = await api(`/api/posts/${postId}/comment`, { method: 'POST', token: u2Token, body: { text: 'Beast mode!' } });
    const reportPost = await api(`/api/posts/${postId}/report`, { method: 'POST', token: u2Token, body: { reason: 'Test moderation check' } });

    const compRes = await api('/api/complaints', {
      method: 'POST',
      token: u2Token,
      body: { subject: `Noise complaint ${ts}`, description: 'Music too loud', category: 'Gym Facility' },
    });
    const compId = compRes.data?._id;
    if (compId) cleanup.complaints.push(compId);

    const modCompList = await api('/api/complaints', { token: modToken });
    const modResolve = compId
      ? await api(`/api/complaints/${compId}`, {
          method: 'PUT',
          token: modToken,
          body: { status: 'Resolved', adminResponse: 'Adjusted gym volume' },
        })
      : { ok: false, status: 0 };
    const auditLogs = await api('/api/admin/audit-logs', { token: saToken });

    check(
      'J4-Moderation',
      'User posts -> User2 likes/comments/reports & complains -> Moderator resolves -> Admin audit',
      post1.ok && likePost.ok && commentPost.ok && reportPost.ok && compRes.ok && modCompList.ok && modResolve.ok && auditLogs.ok,
      `post=${post1.status}, like=${likePost.status}, comment=${commentPost.status}, report=${reportPost.status}, resolve=${modResolve.status}`
    );

    // =========================================================================
    // JOURNEY 5: User <-> GymOwner <-> GymTrainer (Search + Bidirectional Chat)
    // =========================================================================
    const searchAll = await api(`/api/search?q=CP_`, { token: u1Token });
    const msgToOwner = await api('/api/chat', { method: 'POST', token: u1Token, body: { receiver: ownerName, text: 'Hi Owner!' } });
    const msgToTrainer = await api('/api/chat', { method: 'POST', token: u1Token, body: { receiver: trainerName, text: 'Hi Coach!' } });
    const ownerReply = await api('/api/chat', { method: 'POST', token: ownerToken, body: { receiver: userName, text: 'Welcome to our gym!' } });
    const trainerReply = await api('/api/chat', { method: 'POST', token: trainerToken, body: { receiver: userName, text: 'See you at 6pm!' } });
    const convWithOwner = await api(`/api/chat/${encodeURIComponent(userName)}/${encodeURIComponent(ownerName)}`, { token: u1Token });
    const convWithTrainer = await api(`/api/chat/${encodeURIComponent(userName)}/${encodeURIComponent(trainerName)}`, { token: u1Token });

    check(
      'J5-CrossChat',
      'User <-> GymOwner <-> GymTrainer bidirectional chat & search',
      searchAll.ok && msgToOwner.ok && msgToTrainer.ok && ownerReply.ok && trainerReply.ok && convWithOwner.ok && convWithTrainer.ok,
      `ownerMsgs=${Array.isArray(convWithOwner.data) ? convWithOwner.data.length : 0}, trainerMsgs=${Array.isArray(convWithTrainer.data) ? convWithTrainer.data.length : 0}`
    );

    // =========================================================================
    // JOURNEY 6: User Daily Fitness & Nutrition (FoodLog + Bio + Notifications + Rankings)
    // =========================================================================
    const foodsRes = await api('/api/foods/search?q=a&limit=1', { token: u1Token });
    const firstFood = Array.isArray(foodsRes.data) ? foodsRes.data[0] : (foodsRes.data?.foods?.[0] || null);
    const foodLog = firstFood
      ? await api('/api/food-log', {
          method: 'POST',
          token: u1Token,
          body: { mealSlot: 'breakfast', items: [{ foodId: firstFood._id, quantity: 1 }] },
        })
      : { ok: false, status: 0, data: {} };
    if (foodLog.data?._id || foodLog.data?.log?._id) cleanup.foodLogs.push(foodLog.data?._id || foodLog.data?.log?._id);
    const getFood = await api('/api/food-log', { token: u1Token });
    const notifs = await api('/api/notifications/unread-count', { token: u1Token });
    const rankings = await api('/api/users/rankings', { token: u1Token });
    check(
      'J6-DailyUser',
      'User logs food, checks notifications & rankings',
      foodLog.ok && getFood.ok && notifs.ok && rankings.ok,
      `food=${foodLog.status}, getFood=${getFood.status}, notifs=${notifs.status}, rankings=${rankings.status}`
    );

    // =========================================================================
    // JOURNEY 7: SuperAdmin Broadcast, Soft-Delete (Recycle Bin) & User Self-Restore
    // =========================================================================
    const softDel = await api(`/api/admin/users/${u1._id}`, {
      method: 'DELETE',
      token: saToken,
      body: { adminPassword: 'SuperAdmin@123' },
    });
    const loginDeleted = await api('/api/auth/login', {
      method: 'POST',
      body: { email: userEmail, password: pass },
    });
    const selfRestore = await api('/api/auth/restore-self', {
      method: 'POST',
      body: { email: userEmail, password: pass },
    });
    const loginRestored = await api('/api/auth/login', {
      method: 'POST',
      body: { email: userEmail, password: pass },
    });
    check(
      'J7-Governance',
      'SuperAdmin soft-deletes User -> User gets Recycle Bin prompt -> Self-Restores & logs in',
      softDel.ok && loginDeleted.data?.requiresRestore === true && selfRestore.ok && loginRestored.ok,
      `del=${softDel.status}, requiresRestore=${loginDeleted.data?.requiresRestore}, restore=${selfRestore.status}`
    );
  } finally {
    await User.deleteMany({ email: { $in: [userEmail, user2Email] } });
    await GymOwner.deleteMany({ email: ownerEmail });
    await GymTrainer.deleteMany({ email: trainerEmail });
    await FitnessInstructor.deleteMany({ email: instructorEmail });
    await PendingSignup.deleteMany({ email: { $in: [userEmail, user2Email, ownerEmail] } });
    if (cleanup.gyms.length) await Gym.deleteMany({ _id: { $in: cleanup.gyms } });
    if (cleanup.plans.length) await GymPlan.deleteMany({ _id: { $in: cleanup.plans } });
    if (cleanup.posts.length) await Post.deleteMany({ _id: { $in: cleanup.posts } });
    if (cleanup.complaints.length) await Complaint.deleteMany({ _id: { $in: cleanup.complaints } });
    if (cleanup.products.length) await Product.deleteMany({ _id: { $in: cleanup.products } });
    if (cleanup.orders.length) await Order.deleteMany({ _id: { $in: cleanup.orders } });
    await Payment.deleteMany({ paymentId: `PAY_TEST_${ts}` });
    if (cleanup.foodLogs.length) await FoodLog.deleteMany({ _id: { $in: cleanup.foodLogs } });
    await Message.deleteMany({ $or: [{ sender: { $in: [userName, ownerName, trainerName] } }, { receiver: { $in: [userName, ownerName, trainerName] } }] });
    await Attendance.deleteMany({ memberName: userName });
    await TourRequest.deleteMany({ userName });
    await mongoose.disconnect();
  }

  const failed = checks.filter((c) => !c.ok);
  console.log(`\nCross-Panel Summary: ${checks.length - failed.length}/${checks.length} journeys passed.`);
  process.exit(failed.length > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
