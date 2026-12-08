import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });
process.env.NODE_ENV = 'test';

import { getTestMongoUri } from './mongoTestHelper.js';
import app from '../index.js';
import User from '../models/User.js';
import Gym from '../models/Gym.js';
import Post from '../models/Post.js';
import PreMadePlan from '../models/PreMadePlan.js';
import Exercise from '../models/Exercise.js';
import ExerciseRecord from '../models/ExerciseRecord.js';
import UserWorkoutProgram from '../models/UserWorkoutProgram.js';
import GymPlan from '../models/GymPlan.js';
import InstructorRequest from '../models/InstructorRequest.js';
import Notification from '../models/Notification.js';
import Product from '../models/Product.js';
import Attendance from '../models/Attendance.js';

const TEST_PORT = 5133;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

const makeToken = (user) =>
  jwt.sign({ id: user._id }, process.env.JWT_SECRET || 'fallback_secret', { expiresIn: '1d' });

async function runEndToEndPlatformTests() {
  console.log('======================================================================');
  console.log('🧪 GYMSYNC END-TO-END PLATFORM FEATURES TEST SUITE');
  console.log('======================================================================\n');

  let passed = 0;
  let failed = 0;

  const assert = (cond, msg) => {
    if (cond) {
      console.log(`  ✅ PASS: ${msg}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${msg}`);
      failed++;
    }
  };

  let server;
  let uri;

  try {
    uri = await getTestMongoUri();
    await mongoose.connect(uri);
    await new Promise((resolve) => {
      server = app.listen(TEST_PORT, '127.0.0.1', resolve);
    });

    const suffix = Date.now();

    // Seed core users across roles
    const trainee = await User.create({
      name: `Trainee_${suffix}`,
      email: `trainee_${suffix}@example.com`,
      phone: '03001234567',
      password: 'Password123!',
      role: 'User',
      city: 'Lahore',
      fitnessGoal: 'Hypertrophy',
      points: 350,
      streak: 6,
      subscribedGymName: `MetroGym_${suffix}`,
      bioData: { height: 178, weight: 76, fitnessLevel: 'Intermediate', equipmentAccess: 'Full Gym' },
      disclaimerAcceptedAt: new Date()
    });

    const visitor = await User.create({
      name: `Visitor_${suffix}`,
      email: `visitor_${suffix}@example.com`,
      password: 'Password123!',
      role: 'User'
    });

    const instructor = await User.create({
      name: `Instructor_${suffix}`,
      email: `instructor_${suffix}@example.com`,
      password: 'Password123!',
      role: 'FitnessInstructor'
    });

    const owner = await User.create({
      name: `Owner_${suffix}`,
      email: `owner_${suffix}@example.com`,
      password: 'Password123!',
      role: 'GymOwner'
    });

    const trainerA = await User.create({
      name: `TrainerA_${suffix}`,
      email: `trainera_${suffix}@example.com`,
      password: 'Password123!',
      role: 'GymTrainer',
      assignedGymName: `MetroGym_${suffix}`
    });

    const trainerB = await User.create({
      name: `TrainerB_${suffix}`,
      email: `trainerb_${suffix}@example.com`,
      password: 'Password123!',
      role: 'GymTrainer',
      assignedGymName: `MetroGym_${suffix}`
    });

    const storeManager = await User.create({
      name: `StoreMgr_${suffix}`,
      email: `storemgr_${suffix}@example.com`,
      password: 'Password123!',
      role: 'StoreManager'
    });

    const traineeToken = makeToken(trainee);
    const visitorToken = makeToken(visitor);
    const ownerToken = makeToken(owner);
    const trainerAToken = makeToken(trainerA);
    const trainerBToken = makeToken(trainerB);
    const storeMgrToken = makeToken(storeManager);

    // Seed gyms (near vs far, expensive vs cheap)
    const gymNearExpensive = await Gym.create({
      name: `MetroGym_${suffix}`,
      ownerId: owner._id,
      ownerName: owner.name,
      location: 'Gulberg Lahore',
      city: 'Lahore',
      coordinates: { lat: 31.5204, lng: 74.3587 },
      monthlyFee: 8500,
      rating: 4.9,
      approvalStatus: 'Approved',
      isOnline: true,
      subscriptionPaid: true,
      trainerIncluded: true
    });

    const gymFarCheap = await Gym.create({
      name: `BudgetGym_${suffix}`,
      ownerId: owner._id,
      ownerName: owner.name,
      location: 'Johar Town Lahore',
      city: 'Lahore',
      coordinates: { lat: 31.4697, lng: 74.2728 },
      monthlyFee: 2500,
      rating: 4.3,
      approvalStatus: 'Approved',
      isOnline: true,
      subscriptionPaid: true
    });

    // Seed published PreMadePlan & Post
    const calisthenicsPlan = await PreMadePlan.create({
      title: `Calisthenics Rings Hypertrophy ${suffix}`,
      type: 'Workout',
      category: 'Muscle Building',
      goal: 'Muscle Building',
      difficulty: 'Intermediate',
      durationWeeks: 6,
      daysPerWeek: 4,
      equipmentTrack: 'Home (No Equipment)',
      createdBy: instructor.name,
      status: 'published',
      isShared: true,
      weeks: [{
        weekNumber: 1,
        focus: 'Rings Foundation',
        days: [{ dayNumber: 1, focus: 'Upper Rings', exercises: [{ exerciseId: 'ex_ring_dips', exerciseName: 'Ring Dips', name: 'Ring Dips', sets: 3, reps: '8-12' }] }]
      }]
    });

    await Post.create({
      authorName: trainee.name,
      authorId: trainee._id,
      content: `Completed calisthenics rings training at MetroGym_${suffix}!`,
      approvalStatus: 'published',
      isModerated: false
    });

    // Seed ExerciseRecord and completed UserWorkoutProgram for history
    await ExerciseRecord.create({
      userId: String(trainee._id),
      exerciseId: 'ex_barbell_squat',
      exerciseName: 'Barbell Squat',
      setsCompleted: 4,
      repsPerSet: '8',
      weightLifted: 100
    });

    await UserWorkoutProgram.create({
      userId: trainee._id,
      userName: trainee.name,
      sourceProgramId: calisthenicsPlan._id,
      title: `Previous Strength Cycle ${suffix}`,
      goal: 'Strength',
      durationWeeks: 4,
      daysPerWeek: 3,
      isActive: false,
      isCompleted: true,
      completedAt: new Date()
    });

    // ------------------------------------------------------------------
    // 1. AI Program Discovery & Missing Program Forwarding
    // ------------------------------------------------------------------
    console.log('\n--- 1. AI Program Discovery & Trainer Forwarding ---');
    const askRes = await fetch(`${BASE_URL}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${traineeToken}` },
      body: JSON.stringify({ message: 'find a fitness program for me', history: [] })
    });
    const askData = await askRes.json();
    assert(askRes.status === 200 && askData.structuredAction?.type === 'PROGRAM_DISCOVERY_ASK', 'Ambiguous find-program asks user to explain what they want');

    const matchRes = await fetch(`${BASE_URL}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${traineeToken}` },
      body: JSON.stringify({
        message: 'I want a calisthenics rings hypertrophy program',
        history: [
          { role: 'user', content: 'find a fitness program for me' },
          { role: 'assistant', content: askData.content }
        ]
      })
    });
    const matchData = await matchRes.json();
    assert(
      matchRes.status === 200 &&
      matchData.structuredAction?.type === 'PROGRAM_RECOMMENDATIONS' &&
      matchData.structuredAction.programs?.some(p => String(p._id) === String(calisthenicsPlan._id)),
      'AI returns matching human-authored PreMadePlan when available'
    );

    const missRes = await fetch(`${BASE_URL}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${traineeToken}` },
      body: JSON.stringify({
        message: 'underwater synchronized olympic swimming marathon program',
        history: [
          { role: 'user', content: 'find a fitness program for me' },
          { role: 'assistant', content: askData.content }
        ]
      })
    });
    const missData = await missRes.json();
    assert(
      missRes.status === 200 &&
      missData.structuredAction?.type === 'PROGRAM_REQUEST_FORWARDED' &&
      /not available/i.test(missData.content),
      'Unavailable program informs user honestly and returns PROGRAM_REQUEST_FORWARDED'
    );

    const forwardedReq = await InstructorRequest.findById(missData.structuredAction?.forwardedRequest?._id);
    const instructorNotif = await Notification.findOne({ userId: String(instructor._id), title: /Program Suggestion/i });
    assert(Boolean(forwardedReq) && Boolean(instructorNotif), 'Missing program created InstructorRequest & notified FitnessInstructor');

    const directReqRes = await fetch(`${BASE_URL}/api/plans/programs/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${traineeToken}` },
      body: JSON.stringify({ topic: `Kettlebell Endurance ${suffix}`, description: '4-day kettlebell conditioning' })
    });
    assert(directReqRes.status === 201, 'Direct POST /api/plans/programs/request succeeds with 201');

    // ------------------------------------------------------------------
    // 2. Global Search across Users, Gyms, Posts, Programs
    // ------------------------------------------------------------------
    console.log('\n--- 2. Global Search ---');
    const searchRes = await fetch(`${BASE_URL}/api/search?q=${encodeURIComponent(String(suffix))}&type=all`);
    const searchData = await searchRes.json();
    assert(
      searchRes.status === 200 &&
      searchData.users?.some(u => u.name === trainee.name) &&
      searchData.gyms?.some(g => g.name === gymNearExpensive.name) &&
      searchData.posts?.some(p => p.authorName === trainee.name) &&
      searchData.programs?.some(p => p.title === calisthenicsPlan.title),
      'GET /api/search returns matching users, gyms, posts, and programs globally'
    );
    const foundTraineeInSearch = searchData.users.find(u => u.name === trainee.name);
    assert(
      foundTraineeInSearch && !foundTraineeInSearch.email && !foundTraineeInSearch.phone && !foundTraineeInSearch.password,
      'Global search user results never expose email, phone, or password'
    );

    // ------------------------------------------------------------------
    // 3. History, Last Program & Public Profile Privacy
    // ------------------------------------------------------------------
    console.log('\n--- 3. History, Last Program & Privacy Settings ---');
    const ownProfRes = await fetch(`${BASE_URL}/api/users/${encodeURIComponent(trainee.name)}`, {
      headers: { Authorization: `Bearer ${traineeToken}` }
    });
    const ownProf = await ownProfRes.json();
    assert(
      ownProfRes.status === 200 &&
      ownProf.isOwnProfile === true &&
      ownProf.lastProgram?.title === `Previous Strength Cycle ${suffix}` &&
      ownProf.exerciseHistory?.some(e => e.exerciseName === 'Barbell Squat'),
      'Owner profile includes lastProgram and DB exerciseHistory'
    );

    const privRes = await fetch(`${BASE_URL}/api/users/privacy`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${traineeToken}` },
      body: JSON.stringify({
        isProfilePublic: true,
        showActivityHistory: false,
        showStats: false,
        showHealthBio: false,
        showPrograms: false,
        showGymMembership: false
      })
    });
    assert(privRes.status === 200, 'PUT /api/users/privacy saves privacySettings to DB');

    const visProfRes = await fetch(`${BASE_URL}/api/users/${encodeURIComponent(trainee.name)}`, {
      headers: { Authorization: `Bearer ${visitorToken}` }
    });
    const visProf = await visProfRes.json();
    assert(
      visProfRes.status === 200 &&
      visProf.isOwnProfile === false &&
      !visProf.email &&
      !visProf.bioData &&
      !visProf.stats &&
      !visProf.lastProgram &&
      Array.isArray(visProf.exerciseHistory) && visProf.exerciseHistory.length === 0,
      'Visitor profile strictly hides private email, bioData, stats, programs, and exerciseHistory'
    );

    // ------------------------------------------------------------------
    // 4. Live Location Gym Search & Cheapest Sort
    // ------------------------------------------------------------------
    console.log('\n--- 4. Live Location Gym Search & Sorting ---');
    const nearestRes = await fetch(`${BASE_URL}/api/gyms?lat=31.5204&lng=74.3587&sort=nearest&search=${encodeURIComponent(String(suffix))}`);
    const nearestGyms = await nearestRes.json();
    assert(
      nearestRes.status === 200 &&
      nearestGyms.length >= 2 &&
      nearestGyms[0].name === gymNearExpensive.name &&
      typeof nearestGyms[0].distanceKm === 'number',
      'GET /api/gyms?sort=nearest orders closest gym first with Haversine distanceKm'
    );

    const cheapRes = await fetch(`${BASE_URL}/api/gyms?lat=31.5204&lng=74.3587&sort=cheapest&search=${encodeURIComponent(String(suffix))}`);
    const cheapGyms = await cheapRes.json();
    assert(
      cheapRes.status === 200 &&
      cheapGyms.length >= 2 &&
      cheapGyms[0].name === gymFarCheap.name,
      'GET /api/gyms?sort=cheapest orders cheapest monthlyFee gym first'
    );

    // ------------------------------------------------------------------
    // 5. GymTrainer & GymOwner Workspace: Exercises, Attendance, Reusable Programs
    // ------------------------------------------------------------------
    console.log('\n--- 5. GymTrainer & GymOwner Workspace ---');
    const exCreateRes = await fetch(`${BASE_URL}/api/exercises`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${trainerAToken}` },
      body: JSON.stringify({
        name: `TrainerA Press ${suffix}`,
        muscleGroup: 'Chest',
        equipment: 'Dumbbells',
        difficulty: 'Intermediate',
        instructions: 'Press smoothly'
      })
    });
    const exCreated = await exCreateRes.json();
    assert(exCreateRes.status === 201 && String(exCreated.createdById) === String(trainerA._id), 'GymTrainer can create custom exercise with createdById');

    const exDelByOtherRes = await fetch(`${BASE_URL}/api/exercises/${exCreated._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${trainerBToken}` }
    });
    assert(exDelByOtherRes.status === 403, 'Another GymTrainer cannot delete TrainerA exercise (403 ownership guard)');

    const checkInTrainerRes = await fetch(`${BASE_URL}/api/gym-owner/attendance/check-in`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${trainerAToken}` },
      body: JSON.stringify({
        gymId: String(gymNearExpensive._id),
        memberId: String(trainerB._id),
        memberName: trainerB.name,
        attendeeType: 'Trainer',
        notes: 'Morning shift'
      })
    });
    const attCreated = await checkInTrainerRes.json();
    assert(checkInTrainerRes.status === 201 && attCreated.attendeeType === 'Trainer', 'GymTrainer records daily Trainer attendance');

    const trainerAttListRes = await fetch(
      `${BASE_URL}/api/gym-owner/attendance?gymId=${gymNearExpensive._id}&attendeeType=Trainer`,
      { headers: { Authorization: `Bearer ${ownerToken}` } }
    );
    const trainerAttData = await trainerAttListRes.json();
    assert(
      trainerAttListRes.status === 200 &&
      trainerAttData.attendance?.some(a => a.memberName === trainerB.name),
      'GymOwner fetches daily Trainer attendance records'
    );

    const saveProgRes = await fetch(`${BASE_URL}/api/plans/premade`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${trainerAToken}` },
      body: JSON.stringify({
        title: `Gym Power Split ${suffix}`,
        type: 'Workout',
        goal: 'Strength',
        durationWeeks: 4,
        daysPerWeek: 3,
        gymId: String(gymNearExpensive._id),
        gymName: gymNearExpensive.name,
        isShared: true,
        status: 'published',
        weeks: [{ weekNumber: 1, focus: 'Week 1', days: [{ dayNumber: 1, focus: 'Push', exercises: [{ exerciseId: 'ex_bench_press', exerciseName: 'Bench Press', name: 'Bench Press', sets: 3, reps: '8' }] }] }]
      })
    });
    const savedProg = await saveProgRes.json();
    assert(saveProgRes.status === 201 && savedProg.status === 'published', 'GymTrainer creates & saves reusable PreMadePlan');

    const cloneRes = await fetch(`${BASE_URL}/api/plans/premade/${savedProg._id}/clone`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({ title: `Gym Power Split V2 ${suffix}` })
    });
    const clonedProg = await cloneRes.json();
    assert(cloneRes.status === 201 && clonedProg.title === `Gym Power Split V2 ${suffix}`, 'GymOwner clones saved program into a new independent copy');

    const assignRes = await fetch(`${BASE_URL}/api/plans/premade/${savedProg._id}/assign-member`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${trainerAToken}` },
      body: JSON.stringify({ memberId: String(trainee._id), memberName: trainee.name, gymId: String(gymNearExpensive._id) })
    });
    assert(assignRes.status === 201, 'GymTrainer assigns saved program to member');
    const assignedGymPlan = await GymPlan.findOne({ memberName: trainee.name, title: savedProg.title });
    assert(Boolean(assignedGymPlan), 'Assigned saved program creates GymPlan & active UserWorkoutProgram for member');

    // ------------------------------------------------------------------
    // 6. StoreManager Self-Approval Lock
    // ------------------------------------------------------------------
    console.log('\n--- 6. StoreManager Approval Security ---');
    const prodRes = await fetch(`${BASE_URL}/api/store/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${storeMgrToken}` },
      body: JSON.stringify({ name: `Whey Isolate ${suffix}`, category: 'Supplements', price: 4500, stock: 10 })
    });
    const prod = await prodRes.json();
    assert(prodRes.status === 201 && prod.status === 'Pending', 'StoreManager product starts in Pending status');

    const selfApproveStatusRes = await fetch(`${BASE_URL}/api/store/products/${prod._id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${storeMgrToken}` },
      body: JSON.stringify({ status: 'Approved' })
    });
    assert(selfApproveStatusRes.status === 403, 'StoreManager cannot call /products/:id/status to self-approve (403)');

    // Cleanup created test documents
    await Promise.all([
      User.deleteMany({ _id: { $in: [trainee._id, visitor._id, instructor._id, owner._id, trainerA._id, trainerB._id, storeManager._id] } }),
      Gym.deleteMany({ _id: { $in: [gymNearExpensive._id, gymFarCheap._id] } }),
      PreMadePlan.deleteMany({ _id: { $in: [calisthenicsPlan._id, savedProg._id, clonedProg._id] } }),
      Post.deleteMany({ authorId: trainee._id }),
      Exercise.deleteMany({ _id: exCreated._id }),
      ExerciseRecord.deleteMany({ userId: String(trainee._id) }),
      UserWorkoutProgram.deleteMany({ userId: trainee._id }),
      GymPlan.deleteMany({ memberName: trainee.name }),
      InstructorRequest.deleteMany({ fromId: trainee._id }),
      Notification.deleteMany({ userId: String(instructor._id) }),
      Product.deleteMany({ _id: prod._id }),
      Attendance.deleteMany({ gymId: gymNearExpensive._id })
    ]);
  } catch (err) {
    console.error('❌ Test suite fatal error:', err);
    failed++;
  } finally {
    if (server) await new Promise((r) => server.close(r));
    if (mongoose.connection.readyState === 1) await mongoose.disconnect();
  }

  console.log('\n======================================================================');
  console.log(`📊 SUMMARY: ${passed} passed, ${failed} failed`);
  console.log('======================================================================');
  process.exit(failed > 0 ? 1 : 0);
}

runEndToEndPlatformTests();
