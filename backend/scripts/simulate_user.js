import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const API = 'http://127.0.0.1:5000/api';

async function req(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const error = new Error(data?.message || res.statusText);
    error.status = res.status;
    error.data = data;
    throw error;
  }
  return { status: res.status, data };
}

async function runFullUserJourney() {
  console.log('======================================================================');
  console.log('🚀 GYMSYNC END-TO-END USER JOURNEY SIMULATION');
  console.log('======================================================================\n');

  const timestamp = Date.now();
  const testUser = {
    name: `User_${timestamp}`,
    email: `trainee_${timestamp}@testgymsync.com`,
    password: 'TestPassword123!',
    role: 'User'
  };

  let token = null;
  let userId = null;

  // 1. SIGNUP
  console.log(`📌 STEP 1: Registering new user: ${testUser.email}...`);
  try {
    const signupRes = await req(`${API}/auth/register`, {
      method: 'POST',
      body: JSON.stringify(testUser)
    });
    userId = signupRes.data._id;
    token = signupRes.data.token;
    console.log(`   ✅ Registered successfully. User ID: ${userId}`);
    console.log(`   ℹ️ Requires Email Verification: ${signupRes.data.requiresEmailVerification}`);
  } catch (err) {
    console.error('   ❌ Signup failed:', err.data || err.message);
    return;
  }

  // Connect to DB to mark isEmailVerified: true
  await mongoose.connect(process.env.MONGO_URI);
  const usersCol = mongoose.connection.collection('users');
  const dbUser = await usersCol.findOne({ _id: new mongoose.Types.ObjectId(userId) });
  console.log(`   ℹ️ DB User status: isEmailVerified=${dbUser.isEmailVerified}`);

  await usersCol.updateOne(
    { _id: new mongoose.Types.ObjectId(userId) },
    { $set: { isEmailVerified: true, otpCode: null, otpExpires: null } }
  );
  console.log('   ✅ Email marked verified in DB for simulation.');

  const authHeader = { Authorization: `Bearer ${token}` };

  // 2. PROFILE SETUP (BIO COMPLETENESS)
  console.log('\n📌 STEP 2: Updating Profile Bio (Height, Weight, Goals, Equipment)...');
  try {
    const updateRes = await req(`${API}/users/profile`, {
      method: 'PUT',
      headers: authHeader,
      body: JSON.stringify({
        age: 26,
        gender: 'male',
        height: 178, // cm
        weight: 82, // kg
        fitnessLevel: 'intermediate',
        fitnessGoal: 'fat_loss',
        equipmentAccess: 'full_gym',
        trainingDaysPerWeek: 4,
        bio: 'Ready to transform and stay fit with GymSync!'
      })
    });
    console.log('   ✅ Profile updated successfully:', {
      name: updateRes.data.name,
      height: updateRes.data.height,
      weight: updateRes.data.weight,
      fitnessGoal: updateRes.data.fitnessGoal
    });
  } catch (err) {
    console.error('   ❌ Profile update failed:', err.data || err.message);
  }

  // 3. GET USER DASHBOARD DATA
  console.log('\n📌 STEP 3: Loading User Dashboard Summary & Activity...');
  try {
    const profileRes = await req(`${API}/users/profile`, { headers: authHeader });
    console.log('   ✅ User Profile loaded:', {
      isBioComplete: !!(profileRes.data.height && profileRes.data.weight && profileRes.data.age),
      disclaimerAccepted: !!profileRes.data.disclaimerAcceptedAt
    });

    const activePlanRes = await req(`${API}/plans/active`, { headers: authHeader });
    console.log('   ✅ Active Plan endpoint status:', activePlanRes.data ? 'Plan present' : 'No active plan yet');
  } catch (err) {
    console.error('   ❌ Dashboard load issue:', err.data || err.message);
  }

  // 4. BROWSE PAKISTANI FOODS & FOOD LOGGING
  console.log('\n📌 STEP 4: Searching Pakistani Foods & Logging Meals...');
  try {
    const searchRes = await req(`${API}/foods/search?q=chicken`, { headers: authHeader });
    console.log(`   ✅ Food search returned ${searchRes.data?.length || 0} items for "chicken".`);
    if (searchRes.data?.length > 0) {
      const foodItem = searchRes.data[0];
      console.log(`   🥗 First item: "${foodItem.name}" (${foodItem.category}) - ${foodItem.calories} kcal/serving`);

      // Log this food
      const today = new Date().toISOString().split('T')[0];
      const logRes = await req(`${API}/food-log`, {
        method: 'POST',
        headers: authHeader,
        body: JSON.stringify({
          date: today,
          mealType: 'lunch',
          items: [{
            foodId: foodItem._id || foodItem.foodId || 'item-1',
            name: foodItem.name,
            portion: 1.5,
            unit: foodItem.typicalServing?.unit || 'serving',
            grams: (foodItem.typicalServing?.grams || 150) * 1.5,
            calories: Math.round(foodItem.calories * 1.5),
            protein: Math.round((foodItem.macros?.protein || 20) * 1.5),
            carbs: Math.round((foodItem.macros?.carbs || 10) * 1.5),
            fat: Math.round((foodItem.macros?.fat || 5) * 1.5)
          }]
        })
      });
      console.log('   ✅ Food logged successfully. Response:', {
        mealType: logRes.data?.mealType,
        totalKcal: logRes.data?.totalCalories || logRes.data?.items?.[0]?.calories
      });
    }

    // View Daily Diet Summary
    const today = new Date().toISOString().split('T')[0];
    const reportRes = await req(`${API}/food-log/summary?date=${today}`, { headers: authHeader });
    console.log('   ✅ Retrospective Daily Energy Report loaded:', reportRes.data);
  } catch (err) {
    console.error('   ❌ Food log issue:', err.data || err.message);
  }

  // 5. EXPLORE PRE-MADE WORKOUT PROGRAMS
  console.log('\n📌 STEP 5: Browsing Certified Workout Programs Catalogue...');
  try {
    const plansRes = await req(`${API}/plans/pre-made`, { headers: authHeader });
    const plans = plansRes.data || [];
    console.log(`   ✅ Found ${plans.length} available certified workout programs.`);
    if (plans.length > 0) {
      const plan = plans[0];
      console.log(`   🏋️ Sample Program: "${plan.title}" (Level: ${plan.level || plan.difficulty}, Duration: ${plan.durationWeeks || plan.duration} weeks)`);
      
      console.log(`   📥 Attempting to enroll in "${plan.title}"...`);
      try {
        const enrollRes = await req(`${API}/plans/pre-made/${plan._id}/enroll`, {
          method: 'POST',
          headers: authHeader
        });
        console.log('   ✅ Enrolled in program successfully:', enrollRes.data?.message || 'Enrolled');
      } catch (enrollErr) {
        console.log('   ℹ️ Enrollment response:', enrollErr.data?.message || enrollErr.message);
      }
    } else {
      console.log('   ⚠️ No pre-made plans found in database! (Catalogue is empty)');
    }
  } catch (err) {
    console.error('   ❌ Program catalogue issue:', err.data || err.message);
  }

  // 6. EXERCISE LIBRARY
  console.log('\n📌 STEP 6: Exploring Exercise Library...');
  try {
    const exerciseRes = await req(`${API}/exercises?limit=5`, { headers: authHeader });
    const exercises = exerciseRes.data?.exercises || exerciseRes.data || [];
    console.log(`   ✅ Exercise library returned ${exercises.length} sample exercises.`);
    if (exercises.length > 0) {
      console.log(`   💪 Exercise 1: ${exercises[0].name} (Target: ${exercises[0].targetMuscle || exercises[0].bodyPart})`);
    }
  } catch (err) {
    console.error('   ❌ Exercise library issue:', err.data || err.message);
  }

  // 7. AI COACH INTERACTION
  console.log('\n📌 STEP 7: Conversing with AI Coach...');
  try {
    const aiRes = await req(`${API}/ai/chat`, {
      method: 'POST',
      headers: authHeader,
      body: JSON.stringify({
        message: 'Hi coach, I want to lose fat. What should I do today?',
        userContext: {
          fitnessGoal: 'fat_loss',
          fitnessLevel: 'intermediate',
          equipmentAccess: 'full_gym'
        }
      })
    });
    console.log('   ✅ AI Coach response received:');
    console.log('   💬 Reply:', aiRes.data?.content ? aiRes.data.content.substring(0, 150) + '...' : aiRes.data?.message);
    console.log('   🎯 Structured Action:', aiRes.data?.structuredAction?.type || 'None');
  } catch (err) {
    console.error('   ❌ AI Coach issue:', err.data || err.message);
  }

  // 8. GYMS DISCOVERY
  console.log('\n📌 STEP 8: Browsing Approved Gyms...');
  try {
    const gymsRes = await req(`${API}/gyms`, { headers: authHeader });
    const gyms = gymsRes.data || [];
    console.log(`   ✅ Approved Gyms found: ${gyms.length}`);
    if (gyms.length > 0) {
      console.log(`   🏢 Gym 1: "${gyms[0].name}" in ${gyms[0].city || gyms[0].address}`);
    } else {
      console.log('   ℹ️ No approved gyms found yet in the system.');
    }
  } catch (err) {
    console.error('   ❌ Gyms discovery issue:', err.data || err.message);
  }

  // 9. STORE & MERCHANDISE
  console.log('\n📌 STEP 9: Browsing E-Commerce Store...');
  try {
    const storeRes = await req(`${API}/store/products`, { headers: authHeader });
    const products = storeRes.data?.products || storeRes.data || [];
    console.log(`   ✅ Store products count: ${products.length}`);
  } catch (err) {
    console.error('   ❌ Store issue:', err.data || err.message);
  }

  // 10. WEIGHT LOSS ELIGIBILITY CHECK
  console.log('\n📌 STEP 10: Checking Weight Loss Program Eligibility...');
  try {
    const wlRes = await req(`${API}/weight-loss/eligibility`, { headers: authHeader });
    console.log('   ✅ Weight loss eligibility status:', wlRes.data);
  } catch (err) {
    console.error('   ❌ Weight loss eligibility issue:', err.data || err.message);
  }

  // Cleanup simulation user
  console.log('\n🧹 Cleaning up simulation user...');
  await usersCol.deleteOne({ _id: new mongoose.Types.ObjectId(userId) });
  await mongoose.connection.collection('foodlogs').deleteMany({ userId: new mongoose.Types.ObjectId(userId) });
  console.log('   ✅ Simulation user cleaned up.');

  await mongoose.disconnect();
  console.log('\n======================================================================');
  console.log('🏁 SIMULATION COMPLETE');
  console.log('======================================================================');
}

runFullUserJourney();
