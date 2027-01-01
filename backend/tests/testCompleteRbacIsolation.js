import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import http from 'http';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

import { getTestMongoUri } from './mongoTestHelper.js';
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
import Gym from '../models/Gym.js';
import GymPlan from '../models/GymPlan.js';
import Payment from '../models/Payment.js';
import PreMadePlan from '../models/PreMadePlan.js';
import PkFood from '../models/PkFood.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import app from '../index.js';

const results = [];
const runTag = `rbactest_${Date.now()}`;

function record(panel, test, ok, detail = '') {
  results.push({ panel, test, ok, detail });
  const icon = ok ? 'PASS' : 'FAIL';
  console.log(`[${icon}] [${panel}] ${test}${detail ? ` — ${detail}` : ''}`);
}

function makeToken(doc) {
  return jwt.sign(
    { id: String(doc._id), role: doc.role, name: doc.name, email: doc.email },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );
}

async function api(baseUrl, method, urlPath, token = null, body = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

async function run() {
  const testUri = getTestMongoUri();
  // Ensure connectDB() uses test DB
  process.env.MONGO_URI = testUri;
  await mongoose.connect(testUri);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const createdIds = {
    users: [],
    owners: [],
    trainers: [],
    instructors: [],
    managers: [],
    moderators: [],
    admins: [],
    superAdmins: [],
    gyms: [],
    gymPlans: [],
    payments: [],
    preMadePlans: [],
    foods: [],
    products: [],
    orders: [],
  };

  try {
    const pwHash = await bcrypt.hash('TestPass123!', 4);
    const makeEmail = (k) => `${runTag}_${k}@example.test`;

    // 1. Seed isolated accounts across all 8 roles
    const superAdmin = await SuperAdmin.create({ name: `${runTag}_SuperAdmin`, email: makeEmail('sa'), password: pwHash, role: 'SuperAdmin', isEmailVerified: true });
    createdIds.superAdmins.push(superAdmin._id);

    const admin = await Admin.create({ name: `${runTag}_Admin`, email: makeEmail('admin'), password: pwHash, role: 'Admin', isEmailVerified: true });
    createdIds.admins.push(admin._id);

    const moderator = await ComplaintModerator.create({ name: `${runTag}_Mod`, email: makeEmail('mod'), password: pwHash, role: 'ComplaintModerator', isEmailVerified: true });
    createdIds.moderators.push(moderator._id);

    const instructor = await FitnessInstructor.create({ name: `${runTag}_Instructor`, email: makeEmail('fi'), password: pwHash, role: 'FitnessInstructor', isEmailVerified: true });
    createdIds.instructors.push(instructor._id);

    const storeMgrA = await StoreManager.create({ name: `${runTag}_StoreA`, email: makeEmail('sma'), password: pwHash, role: 'StoreManager', isEmailVerified: true });
    const storeMgrB = await StoreManager.create({ name: `${runTag}_StoreB`, email: makeEmail('smb'), password: pwHash, role: 'StoreManager', isEmailVerified: true });
    createdIds.managers.push(storeMgrA._id, storeMgrB._id);

    const ownerA = await GymOwner.create({ name: `${runTag}_OwnerA`, email: makeEmail('goa'), password: pwHash, role: 'GymOwner', isEmailVerified: true });
    const ownerB = await GymOwner.create({ name: `${runTag}_OwnerB`, email: makeEmail('gob'), password: pwHash, role: 'GymOwner', isEmailVerified: true });
    createdIds.owners.push(ownerA._id, ownerB._id);

    // 2. Seed two isolated gyms
    const gymA = await Gym.create({
      name: `${runTag}_GymA`,
      location: 'Karachi A',
      owner: ownerA._id,
      ownerName: ownerA.name,
      ownerEmail: ownerA.email,
      bankDetails: 'SECRET-BANK-A-1234',
      approvalStatus: 'Approved',
      isOnline: true,
      subscriptionPaid: true,
      monthlyFee: 5000,
    });
    const gymB = await Gym.create({
      name: `${runTag}_GymB`,
      location: 'Lahore B',
      owner: ownerB._id,
      ownerName: ownerB.name,
      ownerEmail: ownerB.email,
      bankDetails: 'SECRET-BANK-B-5678',
      approvalStatus: 'Approved',
      isOnline: true,
      subscriptionPaid: true,
      monthlyFee: 6000,
    });
    createdIds.gyms.push(gymA._id, gymB._id);

    const trainerA = await GymTrainer.create({
      name: `${runTag}_TrainerA`,
      email: makeEmail('gta'),
      password: pwHash,
      role: 'GymTrainer',
      isEmailVerified: true,
      assignedBranch: gymA._id,
      assignedGymName: gymA.name,
    });
    createdIds.trainers.push(trainerA._id);

    const userA = await User.create({
      name: `${runTag}_UserA`,
      email: makeEmail('ua'),
      password: pwHash,
      role: 'User',
      isEmailVerified: true,
      subscribedGymName: gymA.name,
    });
    const userB = await User.create({
      name: `${runTag}_UserB`,
      email: makeEmail('ub'),
      password: pwHash,
      role: 'User',
      isEmailVerified: true,
      subscribedGymName: gymB.name,
    });
    createdIds.users.push(userA._id, userB._id);

    // 3. Seed cross-tenant test records
    const planGymA = await GymPlan.create({ gymId: String(gymA._id), memberId: String(userA._id), memberName: userA.name, assignedBy: trainerA.name, planType: 'Workout', title: `${runTag}_PlanA`, description: 'Test Plan A' });
    const planGymB = await GymPlan.create({ gymId: String(gymB._id), memberId: String(userB._id), memberName: userB.name, assignedBy: ownerB.name, planType: 'Workout', title: `${runTag}_PlanB`, description: 'Test Plan B' });
    createdIds.gymPlans.push(planGymA._id, planGymB._id);

    const paymentB = await Payment.create({
      paymentId: `${runTag}_PAYB`,
      userId: userB._id,
      userName: userB.name,
      gymId: gymB._id,
      gymName: gymB.name,
      amount: 6000,
      paymentMethod: 'Cash',
      paymentType: 'GymMembership',
      status: 'PendingCash',
    });
    createdIds.payments.push(paymentB._id);

    const privatePlan = await PreMadePlan.create({
      title: `${runTag}_PrivatePlan`,
      type: 'Workout',
      category: 'Strength',
      status: 'draft',
      isShared: false,
      createdBy: instructor.name,
      createdById: instructor._id,
      authorRole: 'FitnessInstructor',
    });
    const publicPlan = await PreMadePlan.create({
      title: `${runTag}_PublicPlan`,
      type: 'Workout',
      category: 'Strength',
      status: 'published',
      isShared: true,
      createdBy: instructor.name,
      createdById: instructor._id,
      authorRole: 'FitnessInstructor',
    });
    const ownerAPlan = await PreMadePlan.create({
      title: `${runTag}_OwnerAPlan`,
      type: 'Workout',
      category: 'Strength',
      status: 'published',
      isShared: true,
      createdBy: ownerA.name,
      createdById: ownerA._id,
      authorRole: 'GymOwner',
    });
    createdIds.preMadePlans.push(privatePlan._id, publicPlan._id, ownerAPlan._id);

    const foodByInstructor = await PkFood.create({
      foodId: `${runTag}_food_fi`,
      name: `${runTag}_InstructorFood`,
      simpleName: `${runTag}_InstructorFood`,
      category: 'General',
      calories: 200,
      protein: 20,
      carbs: 10,
      fat: 5,
      createdBy: instructor.name,
      createdByRole: 'FitnessInstructor',
    });
    createdIds.foods.push(foodByInstructor._id);

    const prodA = await Product.create({ name: `${runTag}_ProdA`, category: 'Gear', price: 100, stock: 5, image: 'https://example.test/a.jpg', status: 'Approved', createdBy: storeMgrA.name });
    const prodB = await Product.create({ name: `${runTag}_ProdB`, category: 'Gear', price: 200, stock: 5, image: 'https://example.test/b.jpg', status: 'Approved', createdBy: storeMgrB.name });
    createdIds.products.push(prodA._id, prodB._id);

    const orderA = await Order.create({
      orderId: `${runTag}_ORDA`,
      orderCode: `${runTag}_ORDA`,
      paymentId: `${runTag}_OPAYA`,
      userName: userA.name,
      shippingAddress: 'Addr A',
      items: [{ productId: String(prodA._id), name: prodA.name, quantity: 1, price: 100 }],
      totalAmount: 100,
      paymentStatus: 'Pending',
    });
    const orderB = await Order.create({
      orderId: `${runTag}_ORDB`,
      orderCode: `${runTag}_ORDB`,
      paymentId: `${runTag}_OPAYB`,
      userName: userB.name,
      shippingAddress: 'Addr B',
      items: [{ productId: String(prodB._id), name: prodB.name, quantity: 1, price: 200 }],
      totalAmount: 200,
      paymentStatus: 'Pending',
    });
    createdIds.orders.push(orderA._id, orderB._id);

    const tokens = {
      SuperAdmin: makeToken(superAdmin),
      Admin: makeToken(admin),
      ComplaintModerator: makeToken(moderator),
      FitnessInstructor: makeToken(instructor),
      StoreManagerA: makeToken(storeMgrA),
      StoreManagerB: makeToken(storeMgrB),
      GymOwnerA: makeToken(ownerA),
      GymOwnerB: makeToken(ownerB),
      GymTrainerA: makeToken(trainerA),
      UserA: makeToken(userA),
      UserB: makeToken(userB),
    };

    // ===== PANEL 1: SUPERADMIN =====
    record('SuperAdmin', 'Can access /api/admin/audit-logs', (await api(baseUrl, 'GET', '/api/admin/audit-logs', tokens.SuperAdmin)).status === 200);
    record('SuperAdmin', 'Can access /api/admin/stats', (await api(baseUrl, 'GET', '/api/admin/stats', tokens.SuperAdmin)).status === 200);
    record('SuperAdmin', 'Can access /api/admin/users', (await api(baseUrl, 'GET', '/api/admin/users', tokens.SuperAdmin)).status === 200);
    record('SuperAdmin', 'Can access /api/gym-owner/coupons (normalized role)', (await api(baseUrl, 'GET', '/api/gym-owner/coupons', tokens.SuperAdmin)).status === 200);
    record('SuperAdmin', 'Can see bankDetails & ownerEmail on /api/gyms/:id', Boolean((await api(baseUrl, 'GET', `/api/gyms/${gymA._id}`, tokens.SuperAdmin)).data?.bankDetails));

    // ===== PANEL 2: ADMIN =====
    record('Admin', 'Can access /api/admin/stats', (await api(baseUrl, 'GET', '/api/admin/stats', tokens.Admin)).status === 200);
    record('Admin', 'Can access /api/admin/users', (await api(baseUrl, 'GET', '/api/admin/users', tokens.Admin)).status === 200);
    record('Admin', 'Blocked from /api/admin/audit-logs (SuperAdmin-only)', (await api(baseUrl, 'GET', '/api/admin/audit-logs', tokens.Admin)).status === 403);
    record('Admin', 'Can see all store orders', (await api(baseUrl, 'GET', '/api/store/orders', tokens.Admin)).data?.length >= 2);

    // ===== PANEL 3: COMPLAINT MODERATOR =====
    const modStats = await api(baseUrl, 'GET', '/api/admin/stats', tokens.ComplaintModerator);
    record('ComplaintModerator', 'Can access /api/admin/stats (moderator view)', modStats.status === 200 && modStats.data?.isModeratorView === true && modStats.data?.totalRevenue === undefined);
    record('ComplaintModerator', 'Can access /api/admin/posts/reported', (await api(baseUrl, 'GET', '/api/admin/posts/reported', tokens.ComplaintModerator)).status === 200);
    record('ComplaintModerator', 'Blocked from /api/admin/users', (await api(baseUrl, 'GET', '/api/admin/users', tokens.ComplaintModerator)).status === 403);
    record('ComplaintModerator', 'Blocked from /api/admin/audit-logs', (await api(baseUrl, 'GET', '/api/admin/audit-logs', tokens.ComplaintModerator)).status === 403);
    record('ComplaintModerator', 'Blocked from /api/store/orders', (await api(baseUrl, 'GET', '/api/store/orders', tokens.ComplaintModerator)).status === 403);

    // ===== PANEL 4: FITNESS INSTRUCTOR =====
    record('FitnessInstructor', 'Can read own private plan', (await api(baseUrl, 'GET', `/api/plans/premade/${privatePlan._id}`, tokens.FitnessInstructor)).status === 200);
    record('FitnessInstructor', 'Can access /api/instructor-requests', (await api(baseUrl, 'GET', '/api/instructor-requests', tokens.FitnessInstructor)).status === 200);
    const fiAnalytics = await api(baseUrl, 'GET', '/api/plans/trainer/analytics', tokens.FitnessInstructor);
    record('FitnessInstructor', 'Analytics excludes OwnerA plan', fiAnalytics.status === 200 && !(fiAnalytics.data?.programs || []).some(p => String(p._id) === String(ownerAPlan._id)));
    record('FitnessInstructor', 'Blocked from /api/admin/users', (await api(baseUrl, 'GET', '/api/admin/users', tokens.FitnessInstructor)).status === 403);
    record('FitnessInstructor', 'Blocked from /api/store/orders', (await api(baseUrl, 'GET', '/api/store/orders', tokens.FitnessInstructor)).status === 403);

    // ===== PANEL 5: STORE MANAGER =====
    const smAOrders = await api(baseUrl, 'GET', '/api/store/orders', tokens.StoreManagerA);
    record('StoreManager', 'Can access /api/store/orders scoped to own products', smAOrders.status === 200 && smAOrders.data.some(o => o.orderId === orderA.orderId) && !smAOrders.data.some(o => o.orderId === orderB.orderId));
    record('StoreManager', 'Blocked from updating another manager product', (await api(baseUrl, 'PUT', `/api/store/products/${prodB._id}`, tokens.StoreManagerA, { name: 'Hacked' })).status === 403);
    record('StoreManager', 'Blocked from deleting another manager product', (await api(baseUrl, 'DELETE', `/api/store/products/${prodB._id}`, tokens.StoreManagerA)).status === 403);
    record('StoreManager', 'Blocked from /api/admin/users', (await api(baseUrl, 'GET', '/api/admin/users', tokens.StoreManagerA)).status === 403);
    record('StoreManager', 'Blocked from /api/gym-owner/plans', (await api(baseUrl, 'GET', '/api/gym-owner/plans', tokens.StoreManagerA)).status === 403);

    // ===== PANEL 6: GYM OWNER =====
    const ownerAPlans = await api(baseUrl, 'GET', '/api/gym-owner/plans', tokens.GymOwnerA);
    record('GymOwner', 'Unfiltered /api/gym-owner/plans only returns own gym plans', ownerAPlans.status === 200 && ownerAPlans.data.some(p => p.title === planGymA.title) && !ownerAPlans.data.some(p => p.title === planGymB.title));
    record('GymOwner', 'Blocked from querying Gym B plans by gymId', (await api(baseUrl, 'GET', `/api/gym-owner/plans?gymId=${gymB._id}`, tokens.GymOwnerA)).status === 403);
    record('GymOwner', 'Blocked from rejecting Gym B payment', (await api(baseUrl, 'POST', `/api/gym-owner/payments/${paymentB._id}/reject`, tokens.GymOwnerA, { reason: 'x' })).status === 403);
    record('GymOwner', 'Blocked from creating plan for Member B (Gym B)', (await api(baseUrl, 'POST', '/api/gym-owner/plans', tokens.GymOwnerA, { gymId: String(gymB._id), memberName: userB.name, title: 'Inject' })).status === 403);
    record('GymOwner', 'Blocked from modifying global instructor food', (await api(baseUrl, 'PUT', `/api/foods/${foodByInstructor._id}`, tokens.GymOwnerA, { name: 'Hacked' })).status === 403);
    const ownerASearch = await api(baseUrl, 'GET', `/api/plans/trainer/users?q=${runTag}_User`, tokens.GymOwnerA);
    record('GymOwner', 'Trainer user search scoped to own gym & omits email', ownerASearch.status === 200 && ownerASearch.data.some(u => u.name === userA.name) && !ownerASearch.data.some(u => u.name === userB.name) && ownerASearch.data.every(u => u.email === undefined));
    record('GymOwner', 'Can see own gym bankDetails', Boolean((await api(baseUrl, 'GET', `/api/gyms/${gymA._id}`, tokens.GymOwnerA)).data?.bankDetails));
    record('GymOwner', 'Cannot see Gym B bankDetails', (await api(baseUrl, 'GET', `/api/gyms/${gymB._id}`, tokens.GymOwnerA)).data?.bankDetails === undefined);
    record('GymOwner', 'Blocked from /api/admin/users', (await api(baseUrl, 'GET', '/api/admin/users', tokens.GymOwnerA)).status === 403);

    // ===== PANEL 7: GYM TRAINER =====
    record('GymTrainer', 'Can access /api/gym-owner/trainer-workspace', (await api(baseUrl, 'GET', '/api/gym-owner/trainer-workspace', tokens.GymTrainerA)).status === 200);
    record('GymTrainer', 'Can access own gym plans', (await api(baseUrl, 'GET', '/api/gym-owner/plans', tokens.GymTrainerA)).status === 200);
    record('GymTrainer', 'Blocked from Gym B plans', (await api(baseUrl, 'GET', `/api/gym-owner/plans?gymId=${gymB._id}`, tokens.GymTrainerA)).status === 403);
    record('GymTrainer', 'Blocked from /api/gym-owner/payments', (await api(baseUrl, 'GET', '/api/gym-owner/payments', tokens.GymTrainerA)).status === 403);
    record('GymTrainer', 'Blocked from deleting instructor global food', (await api(baseUrl, 'DELETE', `/api/foods/${foodByInstructor._id}`, tokens.GymTrainerA)).status === 403);
    record('GymTrainer', 'Blocked from /api/plans/premade/:id private plan', (await api(baseUrl, 'GET', `/api/plans/premade/${privatePlan._id}`, tokens.GymTrainerA)).status === 403);
    record('GymTrainer', 'Blocked from cloning private plan', (await api(baseUrl, 'POST', `/api/plans/premade/${privatePlan._id}/clone`, tokens.GymTrainerA, {})).status === 403);
    record('GymTrainer', 'Blocked from /api/admin/stats', (await api(baseUrl, 'GET', '/api/admin/stats', tokens.GymTrainerA)).status === 403);

    // ===== PANEL 8: USER (TRAINEE) =====
    const userDash = await api(baseUrl, 'GET', `/api/users/dashboard/${encodeURIComponent(userA.name)}`, tokens.UserA);
    record('User', 'Can access own /api/users/dashboard/:name', userDash.status === 200 && userDash.data?.user?.resetToken === undefined && userDash.data?.user?.otpExpires === undefined);
    record('User', 'Blocked from User B dashboard', (await api(baseUrl, 'GET', `/api/users/dashboard/${encodeURIComponent(userB.name)}`, tokens.UserA)).status === 403);
    const trainerList = await api(baseUrl, 'GET', '/api/users/trainers', tokens.UserA);
    record('User', 'Trainer list omits email addresses', trainerList.status === 200 && trainerList.data.every(t => t.email === undefined));
    record('User', 'Can read published plan', (await api(baseUrl, 'GET', `/api/plans/premade/${publicPlan._id}`, tokens.UserA)).status === 200);
    record('User', 'Blocked from private draft plan', (await api(baseUrl, 'GET', `/api/plans/premade/${privatePlan._id}`, tokens.UserA)).status === 403);
    record('User', 'Blocked from /api/admin/users', (await api(baseUrl, 'GET', '/api/admin/users', tokens.UserA)).status === 403);
    record('User', 'Blocked from /api/gym-owner/plans', (await api(baseUrl, 'GET', '/api/gym-owner/plans', tokens.UserA)).status === 403);
    record('User', 'Blocked from /api/store/orders', (await api(baseUrl, 'GET', '/api/store/orders', tokens.UserA)).status === 403);

    // ===== PANEL 9: GUEST (UNAUTHENTICATED) =====
    const guestGym = await api(baseUrl, 'GET', `/api/gyms/${gymA._id}`);
    record('Guest', 'Public /api/gyms/:id hides bankDetails & ownerEmail', guestGym.status === 200 && guestGym.data?.bankDetails === undefined && guestGym.data?.ownerEmail === undefined);
    record('Guest', 'Blocked from private draft plan', (await api(baseUrl, 'GET', `/api/plans/premade/${privatePlan._id}`)).status === 403);
    record('Guest', 'Blocked from /api/admin/stats', (await api(baseUrl, 'GET', '/api/admin/stats')).status === 401);
    record('Guest', 'Blocked from /api/gym-owner/plans', (await api(baseUrl, 'GET', '/api/gym-owner/plans')).status === 401);
    record('Guest', 'Blocked from /api/store/orders', (await api(baseUrl, 'GET', '/api/store/orders')).status === 401);

    // ===== FRONTEND / ADMIN / MOBILE STATIC GUARD & UI ISOLATION CONTRACTS =====
    const rootDir = path.resolve(__dirname, '../..');
    const read = (p) => fs.readFileSync(path.join(rootDir, p), 'utf8');

    const adminAppSrc = read('admin-frontend/src/AdminApp.jsx');
    record('AdminUI', 'ComplaintModerator redirected from / to /complaints', adminAppSrc.includes("if (roleNormalized === 'complaintmoderator') return <Navigate to=\"/complaints\" replace />;"));
    const adminLayoutSrc = read('admin-frontend/src/layouts/AdminLayout.jsx');
    record('AdminUI', 'Operational Metrics nav gated to isAdmin', adminLayoutSrc.includes('{isAdmin && (\n            <NavLink\n              to="/"'));

    const webAppSrc = read('frontend/src/App.jsx');
    record('WebUI', 'Dead FitnessInstructorDashboard/StoreManagerDashboard imports removed', !webAppSrc.includes('FitnessInstructorDashboard') && !webAppSrc.includes('StoreManagerDashboard'));
    const rightSuggSrc = read('frontend/src/components/layout/RightSuggestions.jsx');
    record('WebUI', 'RightSuggestions excludes Admin/SuperAdmin/ComplaintModerator', rightSuggSrc.includes('isAdminOrMod'));
    const sidebarSrc = read('frontend/src/components/layout/AppSidebar.jsx');
    record('WebUI', 'Reels & Store hidden for staff roles in AppSidebar', sidebarSrc.includes('{!isStaff && (\n              <Link to="/reels"') && sidebarSrc.includes('{!isStaff && (\n              <Link to="/store"'));
    const protectedRouteSrc = read('frontend/src/components/common/ProtectedRoute.jsx');
    record('WebUI', 'ProtectedRoute blocks guest bypass (no isGuestAllowed)', !protectedRouteSrc.includes('isGuestAllowed') && protectedRouteSrc.includes('Boolean(token && (user || userRole) && !isGuest)'));

    const mobOwnerSrc = read('mobile/src/app/gym-owner.tsx');
    record('MobileUI', 'gym-owner.tsx has role guard redirect', mobOwnerSrc.includes('if (!isAuthorized) return <Redirect href="/(tabs)" />;'));
    const mobTrainerSrc = read('mobile/src/app/gym-trainer.tsx');
    record('MobileUI', 'gym-trainer.tsx has role guard redirect', mobTrainerSrc.includes('if (!isAuthorized) return <Redirect href="/(tabs)" />;'));
    const mobMoreSrc = read('mobile/src/app/(tabs)/more.tsx');
    record('MobileUI', 'more.tsx hides trainee menus from staff roles', mobMoreSrc.includes('const isStaff = isStaffRole(role);') && mobMoreSrc.includes('!isStaff'));
  } finally {
    // Cleanup all temporary test documents
    await Promise.allSettled([
      Order.deleteMany({ _id: { $in: createdIds.orders } }),
      Product.deleteMany({ _id: { $in: createdIds.products } }),
      PkFood.deleteMany({ _id: { $in: createdIds.foods } }),
      PreMadePlan.deleteMany({ _id: { $in: createdIds.preMadePlans } }),
      Payment.deleteMany({ _id: { $in: createdIds.payments } }),
      GymPlan.deleteMany({ _id: { $in: createdIds.gymPlans } }),
      Gym.deleteMany({ _id: { $in: createdIds.gyms } }),
      User.deleteMany({ _id: { $in: createdIds.users } }),
      GymTrainer.deleteMany({ _id: { $in: createdIds.trainers } }),
      GymOwner.deleteMany({ _id: { $in: createdIds.owners } }),
      FitnessInstructor.deleteMany({ _id: { $in: createdIds.instructors } }),
      StoreManager.deleteMany({ _id: { $in: createdIds.managers } }),
      ComplaintModerator.deleteMany({ _id: { $in: createdIds.moderators } }),
      Admin.deleteMany({ _id: { $in: createdIds.admins } }),
      SuperAdmin.deleteMany({ _id: { $in: createdIds.superAdmins } }),
    ]);
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }

  const passed = results.filter((r) => r.ok).length;
  const failed = results.filter((r) => !r.ok).length;
  console.log('\n====================================================');
  console.log(`RBAC & PANEL ISOLATION VERIFICATION SUMMARY`);
  console.log(`Total: ${results.length} | Passed: ${passed} | Failed: ${failed}`);
  console.log('====================================================');
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
