import PkFood from '../../models/PkFood.js';
import SiteContent from '../../models/SiteContent.js';

function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatFoodProfile(item) {
  return {
    name: item.simpleName || item.name,
    baseGrams: item.typicalServing?.grams || 100,
    calories: item.calories || 0,
    protein: item.protein || 0,
    carbs: item.carbs || 0,
    fat: item.fat || 0,
  };
}

/**
 * Filter food candidates purely using DB-stored fields on PkFood
 * (`allergens`, `whoShouldLimit`, `tags`, `whoCanEat`) and DB-configured `positiveTags`.
 */
function isCompatibleWithRestrictions(item, restrictions = [], positiveTags = []) {
  const restrictionList = (Array.isArray(restrictions) ? restrictions : [restrictions])
    .map((r) => String(r || '').trim().toLowerCase())
    .filter((r) => r && r !== 'no restrictions' && r !== 'none');

  if (restrictionList.length === 0) return true;

  const allergens = (item.allergens || []).map((a) => String(a).toLowerCase());
  const limitList = (item.whoShouldLimit || []).map((w) => String(w).toLowerCase());
  const tags = (item.tags || []).map((t) => String(t).toLowerCase());
  const whoCanEat = (item.whoCanEat || []).map((w) => String(w).toLowerCase());
  const positiveSet = new Set(positiveTags.map((t) => String(t).trim().toLowerCase()));

  for (const restriction of restrictionList) {
    if (allergens.some((a) => restriction.includes(a) || a.includes(restriction))) {
      return false;
    }
    if (limitList.some((w) => restriction.includes(w) || w.includes(restriction))) {
      return false;
    }
    if (positiveSet.has(restriction) && (tags.length > 0 || whoCanEat.length > 0)) {
      const positiveMatch =
        tags.some((t) => restriction.includes(t)) ||
        whoCanEat.some((w) => restriction.includes(w));
      if (!positiveMatch) return false;
    }
  }
  return true;
}

/**
 * Look up a food item from MongoDB PkFood collection by name/simpleName/alias.
 */
export async function lookupFoodItemFromDb(name) {
  const clean = String(name || '').trim();
  if (!clean) return null;
  const rx = new RegExp(escapeRegex(clean), 'i');
  const doc = await PkFood.findOne({
    $or: [
      { simpleName: rx },
      { name: rx },
      { 'aliases.romanUrdu': rx },
    ],
  }).lean();
  return doc ? formatFoodProfile(doc) : null;
}

/**
 * Find DB-backed food alternatives from PkFood using substitutionGroup or same category.
 */
export async function getAlternativesFromDb(originalItemName, restrictions = []) {
  const clean = String(originalItemName || '').trim();
  if (!clean) return [];

  const rx = new RegExp(escapeRegex(clean), 'i');
  const [matched, masterDoc] = await Promise.all([
    PkFood.findOne({
      $or: [{ name: rx }, { simpleName: rx }, { 'aliases.romanUrdu': rx }],
    }).lean(),
    SiteContent.findOne({ key: 'master_options' }).select('metadata.positiveDietaryTags').lean().catch(() => null),
  ]);

  const positiveTags = Array.isArray(masterDoc?.metadata?.positiveDietaryTags)
    ? masterDoc.metadata.positiveDietaryTags
    : [];

  let candidates = [];
  if (matched?.substitutionGroup) {
    candidates = await PkFood.find({
      substitutionGroup: matched.substitutionGroup,
      _id: { $ne: matched._id },
    })
      .limit(20)
      .lean();
  } else if (matched?.category) {
    candidates = await PkFood.find({
      category: matched.category,
      _id: { $ne: matched._id },
    })
      .limit(20)
      .lean();
  } else {
    candidates = await PkFood.find({ isGymPreferred: true }).limit(20).lean();
  }

  return candidates
    .filter((item) => isCompatibleWithRestrictions(item, restrictions, positiveTags))
    .slice(0, 10)
    .map(formatFoodProfile);
}

// Backward-compatible exports (no static data)
export const FOOD_SUBSTITUTION_GROUPS = {};
export const getAlternatives = getAlternativesFromDb;
export const lookupFoodItem = lookupFoodItemFromDb;
