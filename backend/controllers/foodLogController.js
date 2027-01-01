import PkFood from '../models/PkFood.js';
import FoodLog from '../models/FoodLog.js';
import UserWorkoutProgram from '../models/UserWorkoutProgram.js';
import ActivityLog from '../models/ActivityLog.js';
import SiteContent from '../models/SiteContent.js';
import { computeTodaysEnergy } from '../services/nutrition/dailyEnergyAggregator.js';

// Standard fitness food categories
export const FOOD_CATEGORIES = [
  { id: 'eggs_dairy', label: 'Eggs & Dairy', urdu: '' },
  { id: 'meat_poultry', label: 'Meat & Poultry', urdu: '' },
  { id: 'fish_seafood', label: 'Fish & Seafood', urdu: '' },
  { id: 'vegetables', label: 'Vegetables', urdu: '' },
  { id: 'fruits', label: 'Fruits', urdu: '' },
  { id: 'grains_carbs', label: 'Grains & Complex Carbs', urdu: '' },
  { id: 'legumes_beans', label: 'Beans & Legumes', urdu: '' },
  { id: 'nuts_seeds', label: 'Nuts, Seeds & Healthy Fats', urdu: '' },
  { id: 'breakfast', label: 'Breakfast & Oats', urdu: '' },
  { id: 'healthy_meals', label: 'Balanced Fitness Meals', urdu: '' },
  { id: 'snacks_supplements', label: 'Healthy Snacks & Protein', urdu: '' },
  { id: 'drinks', label: 'Hydration & Healthy Drinks', urdu: '' }
];

/**
 * GET /api/foods/categories
 */
export const getCategories = async (req, res) => {
  try {
    let config = null;
    try {
      config = await SiteContent.findOne({ key: 'master_options' }).select('metadata.foodCategories').lean();
    } catch {
      // Keep a readable category list if the config database is temporarily offline.
    }
    const categories = Array.isArray(config?.metadata?.foodCategories) && config.metadata.foodCategories.length
      ? config.metadata.foodCategories
      : FOOD_CATEGORIES;
    return res.json({
      success: true,
      categories
    });
  } catch (error) {
    console.error('Error fetching categories:', error);
    return res.status(500).json({ error: 'Failed to fetch categories' });
  }
};

/**
 * GET /api/foods/search?q=biryani&category=chawal&limit=25
 */
export const searchFoods = async (req, res) => {
  try {
    const { q, category, tag, mealSlot, minProtein, maxCalories, limit = 50 } = req.query;
    const conditions = [];

    if (category && category !== 'all') {
      conditions.push({ category });
    }

    if (tag && tag !== 'all') {
      conditions.push({ tags: tag });
    }

    if (mealSlot && mealSlot !== 'all') {
      conditions.push({
        $or: [
          { mealSlots: mealSlot },
          { tags: mealSlot }
        ]
      });
    }

    if (minProtein) {
      conditions.push({ protein: { $gte: Number(minProtein) } });
    }

    if (maxCalories) {
      conditions.push({ calories: { $lte: Number(maxCalories) } });
    }

    if (q && q.trim()) {
      const trimmed = q.trim();
      const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      conditions.push({
        $or: [
          { simpleName: regex },
          { name: regex },
          { baseName: regex },
          { 'aliases.romanUrdu': regex },
          { 'aliases.urdu': regex },
          { mainIngredients: regex },
          { tags: regex }
        ]
      });
    }

    const filter = conditions.length > 0 ? { $and: conditions } : {};

    let sortOption = { isGymPreferred: -1, protein: -1, name: 1 };

    let items = [];
    try {
      items = await PkFood.find(filter)
        .limit(Math.min(Number(limit) || 60, 150))
        .sort(sortOption)
        .lean();
    } catch (dbErr) {
      console.warn('PkFood DB query fallback triggered:', dbErr?.message);
      items = [];
    }

    if (q && q.trim() && items.length > 0) {
      // Smart sort for database items
      const queryLower = q.trim().toLowerCase();
      items.sort((a, b) => {
        const aName = (a.simpleName || a.name || '').toLowerCase();
        const bName = (b.simpleName || b.name || '').toLowerCase();
        const aExact = aName === queryLower ? 3 : aName.startsWith(queryLower) ? 2 : 1;
        const bExact = bName === queryLower ? 3 : bName.startsWith(queryLower) ? 2 : 1;
        if (bExact !== aExact) return bExact - aExact;
        const aGym = a.isGymPreferred ? 1 : 0;
        const bGym = b.isGymPreferred ? 1 : 0;
        if (bGym !== aGym) return bGym - aGym;
        return (b.protein || 0) - (a.protein || 0);
      });
    }

    return res.json({
      success: true,
      count: items.length,
      foods: items
    });
  } catch (error) {
    console.error('Error searching Pakistani foods:', error);
    return res.status(500).json({ error: 'Failed to search foods' });
  }
};

/**
 * GET /api/foods/:id
 */
export const getFoodById = async (req, res) => {
  try {
    const { id } = req.params;
    const food = await PkFood.findOne({ $or: [{ foodId: id }, { _id: id }] }).lean();
    if (!food) {
      return res.status(404).json({ error: 'Food item not found' });
    }
    return res.json({ success: true, food });
  } catch (error) {
    console.error('Error fetching food by id:', error);
    return res.status(500).json({ error: 'Failed to fetch food item' });
  }
};

/**
 * Helper to extract optional numeric macro hints from dynamic customFields
 */
const extractMacroHints = (customFields = []) => {
  const findNum = (keywords) => {
    const match = customFields.find(f =>
      keywords.some(k => String(f.label || '').toLowerCase().includes(k))
    );
    if (!match) return undefined;
    const num = parseFloat(String(match.value || '').replace(/[^0-9.]/g, ''));
    return Number.isFinite(num) ? num : undefined;
  };
  return {
    calories: findNum(['calorie', 'kcal', 'energy']),
    protein: findNum(['protein']),
    carbs: findNum(['carb']),
    fat: findNum(['fat'])
  };
};

/**
 * GET /api/foods/field-suggestions
 * Returns all unique custom field labels previously used by trainers/instructors, sorted by frequency
 */
export const getFieldSuggestions = async (req, res) => {
  try {
    const foods = await PkFood.find({ 'customFields.0': { $exists: true } })
      .select('customFields.label')
      .lean();

    const freqMap = new Map();
    const displayMap = new Map();
    foods.forEach(food => {
      (food.customFields || []).forEach(field => {
        const raw = String(field?.label || '').trim();
        if (!raw) return;
        const key = raw.toLowerCase();
        freqMap.set(key, (freqMap.get(key) || 0) + 1);
        if (!displayMap.has(key)) displayMap.set(key, raw);
      });
    });

    const suggestions = Array.from(freqMap.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([key]) => displayMap.get(key));

    return res.json({ success: true, suggestions });
  } catch (error) {
    console.error('Error fetching field suggestions:', error);
    return res.status(500).json({ error: 'Failed to fetch field suggestions' });
  }
};

/**
 * POST /api/foods
 * Create a new food item with dynamic trainer-defined customFields
 */
export const createFood = async (req, res) => {
  try {
    const { name, customFields } = req.body;
    const trimmedName = String(name || '').trim();
    if (!trimmedName) {
      return res.status(400).json({ message: 'Food name is required' });
    }

    const cleanedFields = Array.isArray(customFields)
      ? customFields
          .map(f => ({
            label: String(f?.label || '').trim(),
            value: String(f?.value ?? '').trim()
          }))
          .filter(f => f.label.length > 0)
      : [];

    const hints = extractMacroHints(cleanedFields);
    const foodId = `food_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const created = await PkFood.create({
      foodId,
      name: trimmedName,
      simpleName: trimmedName,
      category: 'General',
      typicalServing: { unit: 'serving', grams: 100 },
      calories: hints.calories ?? 0,
      protein: hints.protein ?? 0,
      carbs: hints.carbs ?? 0,
      fat: hints.fat ?? 0,
      customFields: cleanedFields,
      createdBy: req.user?.name || 'Fitness Trainer',
      createdByRole: req.user?.role || 'FitnessInstructor',
      source: 'Trainer / Instructor Food Library'
    });

    return res.status(201).json({ success: true, food: created });
  } catch (error) {
    console.error('Error creating food item:', error);
    return res.status(500).json({ message: 'Failed to create food item' });
  }
};

/**
 * PUT /api/foods/:id
 * Update an existing food item and its dynamic customFields
 */
export const updateFood = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, customFields } = req.body;
    const food = await PkFood.findOne({ $or: [{ foodId: id }, { _id: id }] });
    if (!food) {
      return res.status(404).json({ message: 'Food item not found' });
    }
    const canModify = ['Admin', 'SuperAdmin', 'FitnessInstructor'].includes(req.user?.role) ||
      (food.createdBy && req.user?.name && food.createdBy === req.user.name);
    if (!canModify) {
      return res.status(403).json({ message: 'Not authorized to modify this global food item' });
    }

    if (name !== undefined && String(name).trim()) {
      food.name = String(name).trim();
      food.simpleName = food.name;
    }

    if (Array.isArray(customFields)) {
      const cleanedFields = customFields
        .map(f => ({
          label: String(f?.label || '').trim(),
          value: String(f?.value ?? '').trim()
        }))
        .filter(f => f.label.length > 0);
      food.customFields = cleanedFields;
      const hints = extractMacroHints(cleanedFields);
      if (hints.calories !== undefined) food.calories = hints.calories;
      if (hints.protein !== undefined) food.protein = hints.protein;
      if (hints.carbs !== undefined) food.carbs = hints.carbs;
      if (hints.fat !== undefined) food.fat = hints.fat;
    }

    await food.save();
    return res.json({ success: true, food });
  } catch (error) {
    console.error('Error updating food item:', error);
    return res.status(500).json({ message: 'Failed to update food item' });
  }
};

/**
 * DELETE /api/foods/:id
 * Delete a food item from the Food Library
 */
export const deleteFood = async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await PkFood.findOne({ $or: [{ foodId: id }, { _id: id }] });
    if (!existing) {
      return res.status(404).json({ message: 'Food item not found' });
    }
    const canDelete = ['Admin', 'SuperAdmin', 'FitnessInstructor'].includes(req.user?.role) ||
      (existing.createdBy && req.user?.name && existing.createdBy === req.user.name);
    if (!canDelete) {
      return res.status(403).json({ message: 'Not authorized to delete this global food item' });
    }
    await existing.deleteOne();
    return res.json({ success: true, message: 'Food item deleted' });
  } catch (error) {
    console.error('Error deleting food item:', error);
    return res.status(500).json({ message: 'Failed to delete food item' });
  }
};

/**
 * Helper to compute today's date in YYYY-MM-DD
 */
function getTodayDateStr() {
  const now = new Date();
  return now.toISOString().split('T')[0];
}

/**
 * POST /api/food-log
 * Body: { date, mealSlot, items: [{ foodId, quantity }], notes }
 */
export const logFood = async (req, res) => {
  try {
    const userId = req.user._id;
    const { date, mealSlot = 'lunch', items = [], notes = '' } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'At least one food item is required.' });
    }

    const targetDate = date || getTodayDateStr();
    const todayStr = getTodayDateStr();
    const isBackfilled = targetDate < todayStr;

    const populatedItems = [];
    let totalCaloriesEstimated = 0;
    let totalProteinG = 0;
    let totalCarbsG = 0;
    let totalFatG = 0;

    for (const rawItem of items) {
      const { foodId, quantity = 1 } = rawItem;
      const numQty = Math.max(0.25, Math.min(10, Number(quantity) || 1));

      const food = await PkFood.findOne({ $or: [{ foodId }, { _id: foodId }] }).lean();
      if (!food) {
        continue;
      }

      const calEstimate = Math.round(food.calories * numQty);
      const rangeMargin = Math.round(calEstimate * (food.estimateRangePercent || 15) / 100);
      const minCal = Math.max(0, calEstimate - rangeMargin);
      const maxCal = calEstimate + rangeMargin;

      const p = Number((food.protein * numQty).toFixed(1));
      const c = Number((food.carbs * numQty).toFixed(1));
      const f = Number((food.fat * numQty).toFixed(1));
      const fib = Number(((food.fiber || 0) * numQty).toFixed(1));

      populatedItems.push({
        foodId: food.foodId,
        name: food.name,
        category: food.category,
        servingUnit: food.typicalServing?.unit || 'serving',
        servingGrams: Math.round((food.typicalServing?.grams || 100) * numQty),
        quantity: numQty,
        caloriesEstimated: calEstimate,
        caloriesRangeMin: minCal,
        caloriesRangeMax: maxCal,
        proteinG: p,
        carbsG: c,
        fatG: f,
        fiberG: fib,
        whoShouldLimit: food.whoShouldLimit || []
      });

      totalCaloriesEstimated += calEstimate;
      totalProteinG += p;
      totalCarbsG += c;
      totalFatG += f;
    }

    if (populatedItems.length === 0) {
      return res.status(400).json({ error: 'Could not find any of the requested food items.' });
    }

    const totalRangeMargin = Math.round(totalCaloriesEstimated * 0.15);
    const totalCaloriesRangeMin = Math.max(0, totalCaloriesEstimated - totalRangeMargin);
    const totalCaloriesRangeMax = totalCaloriesEstimated + totalRangeMargin;

    const newLog = new FoodLog({
      userId,
      date: targetDate,
      mealSlot,
      items: populatedItems,
      totalCaloriesEstimated,
      totalCaloriesRangeMin,
      totalCaloriesRangeMax,
      totalProteinG: Number(totalProteinG.toFixed(1)),
      totalCarbsG: Number(totalCarbsG.toFixed(1)),
      totalFatG: Number(totalFatG.toFixed(1)),
      notes,
      isBackfilled,
      loggedAt: new Date()
    });

    await newLog.save();

    return res.status(201).json({
      success: true,
      message: isBackfilled 
        ? `Logged food for ${targetDate} (backfill recorded)`
        : 'Food logged successfully',
      foodLog: newLog
    });
  } catch (error) {
    console.error('Error logging food:', error);
    return res.status(500).json({ error: 'Failed to record food log' });
  }
};

/**
 * GET /api/food-log?date=YYYY-MM-DD
 */
export const getFoodLogs = async (req, res) => {
  try {
    const userId = req.user._id;
    const { date, startDate, endDate } = req.query;

    const filter = { userId };
    if (date) {
      filter.date = date;
    } else if (startDate && endDate) {
      filter.date = { $gte: startDate, $lte: endDate };
    } else {
      filter.date = getTodayDateStr();
    }

    const logs = await FoodLog.find(filter).sort({ date: -1, loggedAt: -1 }).lean();

    const summary = {
      totalEstimatedCalories: logs.reduce((acc, l) => acc + (l.totalCaloriesEstimated || 0), 0),
      totalRangeMin: logs.reduce((acc, l) => acc + (l.totalCaloriesRangeMin || 0), 0),
      totalRangeMax: logs.reduce((acc, l) => acc + (l.totalCaloriesRangeMax || 0), 0),
      totalProteinG: Number(logs.reduce((acc, l) => acc + (l.totalProteinG || 0), 0).toFixed(1)),
      totalCarbsG: Number(logs.reduce((acc, l) => acc + (l.totalCarbsG || 0), 0).toFixed(1)),
      totalFatG: Number(logs.reduce((acc, l) => acc + (l.totalFatG || 0), 0).toFixed(1))
    };

    return res.json({
      success: true,
      date: filter.date,
      count: logs.length,
      summary,
      logs
    });
  } catch (error) {
    console.error('Error fetching food logs:', error);
    return res.status(500).json({ error: 'Failed to fetch food logs' });
  }
};

/**
 * DELETE /api/food-log/:id
 */
export const deleteFoodLog = async (req, res) => {
  try {
    const userId = req.user._id;
    const { id } = req.params;

    const deleted = await FoodLog.findOneAndDelete({ _id: id, userId });
    if (!deleted) {
      return res.status(404).json({ error: 'Food log not found or unauthorized' });
    }

    return res.json({
      success: true,
      message: 'Food log entry deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting food log:', error);
    return res.status(500).json({ error: 'Failed to delete food log' });
  }
};

/**
 * GET /api/food-log/report?date=YYYY-MM-DD&range=day|week
 * Pure TRACK + REPORT: provides observational report of estimated intake vs estimated expenditure.
 * Strictly NEVER outputs dietary prescriptions or target assignments (Rule R2).
 */
export const getDietReport = async (req, res) => {
  try {
    const userId = req.user._id;
    const { date = getTodayDateStr(), range = 'day' } = req.query;

    const targetDates = [];
    if (range === 'week') {
      const base = new Date(date);
      for (let i = 6; i >= 0; i--) {
        const d = new Date(base);
        d.setDate(d.getDate() - i);
        targetDates.push(d.toISOString().split('T')[0]);
      }
    } else {
      targetDates.push(date);
    }

    const dailyBreakdown = [];
    let totalIntakeKcal = 0;
    let totalIntakeMin = 0;
    let totalIntakeMax = 0;
    let totalWorkoutBurn = 0;
    let totalWalkingBurn = 0;
    let totalExpenditure = 0;
    let totalProteinG = 0;
    let totalCarbsG = 0;
    let totalFatG = 0;

    for (const dStr of targetDates) {
      const energy = await computeTodaysEnergy(userId, dStr, {
        UserWorkoutProgram,
        ActivityLog,
        FoodLog
      });

      const dayLogs = await FoodLog.find({ userId, date: dStr }).lean();
      const dayIntakeMin = dayLogs.reduce((acc, l) => acc + (l.totalCaloriesRangeMin || 0), 0);
      const dayIntakeMax = dayLogs.reduce((acc, l) => acc + (l.totalCaloriesRangeMax || 0), 0);
      const dayProtein = dayLogs.reduce((acc, l) => acc + (l.totalProteinG || 0), 0);
      const dayCarbs = dayLogs.reduce((acc, l) => acc + (l.totalCarbsG || 0), 0);
      const dayFat = dayLogs.reduce((acc, l) => acc + (l.totalFatG || 0), 0);

      dailyBreakdown.push({
        date: dStr,
        estimatedIntakeKcal: energy.eatenKcal,
        intakeRange: {
          min: dayIntakeMin || Math.round(energy.eatenKcal * 0.85),
          max: dayIntakeMax || Math.round(energy.eatenKcal * 1.15)
        },
        workoutBurnKcal: energy.workoutKcal,
        walkingBurnKcal: energy.walkingKcal,
        totalEstimatedExpenditureKcal: energy.estimatedExpenditure,
        energyBalanceKcal: energy.balance,
        mealsLoggedCount: dayLogs.length,
        macros: {
          proteinG: Number(dayProtein.toFixed(1)),
          carbsG: Number(dayCarbs.toFixed(1)),
          fatG: Number(dayFat.toFixed(1))
        }
      });

      totalIntakeKcal += energy.eatenKcal;
      totalIntakeMin += (dayIntakeMin || Math.round(energy.eatenKcal * 0.85));
      totalIntakeMax += (dayIntakeMax || Math.round(energy.eatenKcal * 1.15));
      totalWorkoutBurn += energy.workoutKcal;
      totalWalkingBurn += energy.walkingKcal;
      totalExpenditure += energy.estimatedExpenditure;
      totalProteinG += dayProtein;
      totalCarbsG += dayCarbs;
      totalFatG += dayFat;
    }

    const count = targetDates.length;
    const netBalanceKcal = totalIntakeKcal - totalExpenditure;

    return res.json({
      success: true,
      reportType: range === 'week' ? 'weekly_summary' : 'daily_summary',
      period: {
        startDate: targetDates[0],
        endDate: targetDates[targetDates.length - 1],
        daysCount: count
      },
      dailyBreakdown,
      totals: {
        totalIntakeKcal,
        intakeRange: {
          min: totalIntakeMin,
          max: totalIntakeMax
        },
        totalWorkoutBurnKcal: totalWorkoutBurn,
        totalWalkingBurnKcal: totalWalkingBurn,
        totalExpenditureKcal: totalExpenditure,
        netBalanceKcal
      },
      averages: {
        avgDailyIntakeKcal: Math.round(totalIntakeKcal / count),
        avgDailyExpenditureKcal: Math.round(totalExpenditure / count)
      },
      macroBreakdown: {
        proteinG: Number(totalProteinG.toFixed(1)),
        carbsG: Number(totalCarbsG.toFixed(1)),
        fatG: Number(totalFatG.toFixed(1))
      },
      complianceNote: 'GymSync tracks and reports your logged food and activity. GymSync does not prescribe or assign calorie limits or diet plans (Rule R2).'
    });
  } catch (error) {
    console.error('Error generating diet report:', error);
    return res.status(500).json({ error: 'Failed to generate diet report' });
  }
};
