import { findAllAccounts } from '../utils/accountResolver.js';
import Gym from '../models/Gym.js';
import Post from '../models/Post.js';
import PreMadePlan from '../models/PreMadePlan.js';
import { escapeRegex } from '../utils/validation.js';
import { sanitizePublicProfile } from '../services/ai/workoutBuddyFinder.js';
import SiteContent from '../models/SiteContent.js';
import { parseNaturalSearchFilter, syncSearchFiltersFromDatabase } from '../services/ai/searchFilterAI.js';

const DEFAULT_TRAINING_TAGS = [
  { label: 'Cardio', category: 'training' },
  { label: 'Strength', category: 'training' },
  { label: 'Weight Loss', category: 'training' },
  { label: 'HIIT', category: 'training' },
  { label: 'Yoga', category: 'training' },
  { label: 'Muscle Gain', category: 'training' },
  { label: 'Beginner', category: 'training' },
  { label: 'Home Workout', category: 'training' }
];

const DEFAULT_AREA_TAGS = [
  { label: 'Lines Area', category: 'location' },
  { label: 'Clifton', category: 'location' },
  { label: 'Gulshan', category: 'location' },
  { label: 'DHA', category: 'location' },
  { label: 'Saddar', category: 'location' },
  { label: 'Johar', category: 'location' }
];

let searchOptionCache = null;
let searchOptionCacheAt = 0;

export function invalidateSearchOptionCache() {
  searchOptionCache = null;
  searchOptionCacheAt = 0;
}
async function getSearchOptionLists() {
  if (searchOptionCache && Date.now() - searchOptionCacheAt < 60_000) return searchOptionCache;
  try {
    const doc = await SiteContent.findOne({ key: 'master_options' }).select('metadata.trainingTags metadata.areaSuggestions').lean();
    searchOptionCache = {
      trainingTags: doc?.metadata?.trainingTags?.length ? doc.metadata.trainingTags : DEFAULT_TRAINING_TAGS.map((t) => t.label),
      areaSuggestions: doc?.metadata?.areaSuggestions?.length ? doc.metadata.areaSuggestions : DEFAULT_AREA_TAGS.map((t) => t.label),
    };
    searchOptionCacheAt = Date.now();
  } catch {
    searchOptionCache = {
      trainingTags: DEFAULT_TRAINING_TAGS.map((t) => t.label),
      areaSuggestions: DEFAULT_AREA_TAGS.map((t) => t.label),
    };
    searchOptionCacheAt = Date.now();
  }
  return searchOptionCache;
}

/**
 * @desc    Unified Global Search across Users, Gyms, Posts, and Programs with tag & popup filters
 * @route   GET /api/search?q=...&type=all|users|gyms|posts|programs&limit=20
 * @access  Public (respects privacy & moderation flags)
 */
export const globalSearch = async (req, res) => {
  try {
    const rawQuery = String(req.query.q || req.query.query || '').trim();
    const type = String(req.query.type || 'all').toLowerCase();
    const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || 20));

    // Optional structured filters from Filter Modal & Tag chips
    const tagFilter = String(req.query.tag || req.query.trainingType || '').trim();
    const areaFilter = String(req.query.area || req.query.location || '').trim();
    const genderAccess = String(req.query.genderAccess || '').toLowerCase(); // 'women' | 'coed' | ''
    const femaleTrainer = String(req.query.femaleTrainer || '').toLowerCase() === 'true';
    const hasTrainer = String(req.query.hasTrainer || '').toLowerCase() === 'true';
    const minPrice = req.query.minPrice !== undefined && req.query.minPrice !== '' ? Number(req.query.minPrice) : null;
    const maxPrice = req.query.maxPrice !== undefined && req.query.maxPrice !== '' ? Number(req.query.maxPrice) : null;
    const postTypeFilter = String(req.query.postType || '').trim();
    const difficultyFilter = String(req.query.difficulty || '').trim();
    const roleFilter = String(req.query.role || '').trim();

    const hasActiveFilters = Boolean(
      tagFilter ||
      areaFilter ||
      genderAccess ||
      femaleTrainer ||
      hasTrainer ||
      (Number.isFinite(minPrice) && minPrice >= 0) ||
      (Number.isFinite(maxPrice) && maxPrice > 0) ||
      postTypeFilter ||
      difficultyFilter ||
      roleFilter
    );

    // Build dynamic tag suggestions from live Gyms/Posts/Programs + defaults
    const buildSuggestedTags = async (qStr) => {
      const seen = new Set();
      const collected = [];
      const addTag = (label, category) => {
        const clean = String(label || '').trim();
        if (!clean || clean.length > 32) return;
        const key = clean.toLowerCase();
        if (seen.has(key)) return;
        seen.add(key);
        collected.push({ label: clean, category });
      };

      try {
        const [recentPosts, liveGyms] = await Promise.all([
          Post.find({ isModerated: { $ne: true } })
            .select('tags locationTag postType')
            .sort({ createdAt: -1 })
            .limit(40)
            .lean(),
          Gym.find({ approvalStatus: 'Approved', isOnline: true, subscriptionPaid: true })
            .select('city location facilities')
            .limit(40)
            .lean()
        ]);

        recentPosts.forEach(p => {
          (p.tags || []).forEach(t => addTag(t, 'tag'));
          if (p.locationTag) addTag(p.locationTag, 'location');
        });
        liveGyms.forEach(g => {
          if (g.city) addTag(g.city, 'location');
          if (g.location && g.location !== 'Location Pending') addTag(g.location, 'location');
          (g.facilities || []).forEach(f => addTag(f, 'training'));
        });
      } catch {
        // Fallback silently to default tags
      }

      const optionConfig = await getSearchOptionLists();
      optionConfig.trainingTags.forEach((tag) => addTag(typeof tag === 'object' ? tag.label : tag, 'training'));
      optionConfig.areaSuggestions.forEach((tag) => addTag(typeof tag === 'object' ? tag.label : tag, 'location'));

      if (!qStr) return collected.slice(0, 14);
      const qLow = qStr.toLowerCase();
      return collected
        .filter(t => t.label.toLowerCase().includes(qLow))
        .slice(0, 12);
    };

    const suggestedTags = await buildSuggestedTags(rawQuery);

    if (!rawQuery && !hasActiveFilters) {
      return res.json({
        query: '',
        users: [],
        gyms: [],
        posts: [],
        programs: [],
        suggestedTags,
        totalCount: 0
      });
    }

    const rx = rawQuery ? new RegExp(escapeRegex(rawQuery), 'i') : null;
    const tagRx = tagFilter ? new RegExp(escapeRegex(tagFilter), 'i') : null;
    const areaRx = areaFilter ? new RegExp(escapeRegex(areaFilter), 'i') : null;

    const shouldSearch = (target) => type === 'all' || type === target;

    // ── Users Query ────────────────────────────────────────────────────────
    const userFilter = {
      isDeleted: { $ne: true },
      isBanned: { $ne: true },
      isDeactivated: { $ne: true },
      accountStatus: { $nin: ['Banned', 'Suspended', 'Deactivated', 'Deleted'] },
      'privacySettings.isProfilePublic': { $ne: false }
    };
    if (rx) {
      userFilter.$or = [
        { name: rx },
        { username: rx },
        { city: rx },
        { fitnessGoal: rx },
        { bio: rx }
      ];
    }
    if (areaRx) {
      userFilter.city = areaRx;
    }
    if (tagRx) {
      userFilter.$and = userFilter.$and || [];
      userFilter.$and.push({
        $or: [{ fitnessGoal: tagRx }, { bio: tagRx }, { city: tagRx }]
      });
    }
    if (roleFilter) {
      userFilter.role = new RegExp(`^${escapeRegex(roleFilter)}$`, 'i');
    }

    // ── Gyms Query ─────────────────────────────────────────────────────────
    const gymFilter = {
      approvalStatus: 'Approved',
      isOnline: true,
      subscriptionPaid: true
    };
    const gymAnd = [];
    if (rx) {
      gymAnd.push({
        $or: [
          { name: rx },
          { branchName: rx },
          { location: rx },
          { city: rx },
          { address: rx },
          { description: rx },
          { facilities: rx }
        ]
      });
    }
    if (areaRx) {
      gymAnd.push({
        $or: [{ location: areaRx }, { address: areaRx }, { city: areaRx }, { branchName: areaRx }]
      });
    }
    if (tagRx) {
      gymAnd.push({
        $or: [
          { facilities: tagRx },
          { description: tagRx },
          { location: tagRx },
          { city: tagRx },
          { 'equipmentStatus.category': tagRx },
          { 'equipmentStatus.name': tagRx }
        ]
      });
    }
    if (genderAccess === 'women') {
      gymAnd.push({
        $or: [
          { femaleFriendly: true },
          { femaleTrainerAvailable: true },
          { ladiesHours: { $nin: ['', null] } },
          { name: /ladies|women|female/i },
          { description: /ladies|women|female/i }
        ]
      });
    } else if (genderAccess === 'coed') {
      gymAnd.push({
        name: { $not: /ladies\s*only|women\s*only|female\s*only/i },
        description: { $not: /ladies\s*only|women\s*only|female\s*only/i }
      });
    }
    if (femaleTrainer) {
      gymAnd.push({ femaleTrainerAvailable: true });
    }
    if (hasTrainer) {
      gymAnd.push({
        $or: [
          { trainerIncluded: true },
          { 'trainerPolicy.guidanceTrainer': true },
          { 'trainerPolicy.personalTrainer': true }
        ]
      });
    }
    if (Number.isFinite(minPrice) && minPrice >= 0) {
      gymAnd.push({ monthlyFee: { $gte: minPrice } });
    }
    if (Number.isFinite(maxPrice) && maxPrice > 0) {
      gymAnd.push({ monthlyFee: { $lte: maxPrice } });
    }
    if (gymAnd.length > 0) {
      gymFilter.$and = gymAnd;
    }

    // ── Posts Query ────────────────────────────────────────────────────────
    const postFilter = {
      isModerated: { $ne: true },
      approvalStatus: { $in: ['published', 'approved', null] }
    };
    const postAnd = [];
    if (rx) {
      postAnd.push({
        $or: [
          { title: rx },
          { content: rx },
          { tags: rx },
          { locationTag: rx },
          { authorName: rx },
          { gymName: rx },
          { postType: rx }
        ]
      });
    }
    if (tagRx) {
      postAnd.push({
        $or: [{ tags: tagRx }, { postType: tagRx }, { locationTag: tagRx }, { title: tagRx }, { content: tagRx }]
      });
    }
    if (areaRx) {
      postAnd.push({
        $or: [{ locationTag: areaRx }, { gymName: areaRx }, { content: areaRx }]
      });
    }
    if (postTypeFilter) {
      postAnd.push({ postType: new RegExp(`^${escapeRegex(postTypeFilter)}$`, 'i') });
    }
    if (postAnd.length > 0) {
      postFilter.$and = postAnd;
    }

    // ── Programs Query ─────────────────────────────────────────────────────
    const programFilter = {
      status: 'published',
      type: { $in: ['Workout', 'workout'] }
    };
    const progAnd = [];
    if (rx) {
      progAnd.push({
        $or: [
          { title: rx },
          { goal: rx },
          { category: rx },
          { description: rx },
          { createdBy: rx },
          { tags: rx },
          { sportTags: rx }
        ]
      });
    }
    if (tagRx) {
      progAnd.push({
        $or: [{ tags: tagRx }, { sportTags: tagRx }, { goal: tagRx }, { category: tagRx }, { title: tagRx }]
      });
    }
    if (difficultyFilter) {
      progAnd.push({ difficulty: new RegExp(`^${escapeRegex(difficultyFilter)}$`, 'i') });
    }
    if (progAnd.length > 0) {
      programFilter.$and = progAnd;
    }

    const [usersRaw, gymsRaw, postsRaw, programsRaw] = await Promise.all([
      shouldSearch('users')
        ? findAllAccounts(userFilter, {
            includeAdmin: false,
            select: '_id name username role profilePic city subscribedGymName fitnessGoal bio privacySettings',
            lean: true,
            limit,
          })
        : Promise.resolve([]),

      shouldSearch('gyms')
        ? Gym.find(gymFilter)
            .select('_id name branchName location address city coordinates monthlyFee rating equipmentImages facilities trainerIncluded trainerPolicy femaleFriendly femaleTrainerAvailable ladiesHours')
            .limit(limit)
            .lean()
        : Promise.resolve([]),

      shouldSearch('posts')
        ? Post.find(postFilter)
            .select('_id title tags locationTag authorName authorRole gymName postType content mediaUrl likes comments createdAt')
            .sort({ createdAt: -1 })
            .limit(limit)
            .lean()
        : Promise.resolve([]),

      shouldSearch('programs')
        ? PreMadePlan.find(programFilter)
            .select('_id title goal category difficulty durationWeeks daysPerWeek equipmentTrack createdBy description tags sportTags')
            .sort({ createdAt: -1 })
            .limit(limit)
            .lean()
        : Promise.resolve([])
    ]);

    const users = usersRaw.map(u => {
      const safe = sanitizePublicProfile(u);
      safe.role = u.role || 'User';
      if (u.privacySettings?.showGymMembership === false) {
        delete safe.subscribedGymName;
      }
      return safe;
    });

    const gyms = gymsRaw.map(g => ({
      _id: g._id,
      id: g._id,
      name: g.name,
      branchName: g.branchName || g.name,
      location: g.location || g.address || g.city,
      city: g.city || '',
      coordinates: g.coordinates || null,
      monthlyFee: Number(g.monthlyFee) || 0,
      rating: g.rating || 0,
      trainerIncluded: Boolean(g.trainerIncluded || g.trainerPolicy?.guidanceTrainer || g.trainerPolicy?.personalTrainer),
      femaleFriendly: Boolean(g.femaleFriendly),
      femaleTrainerAvailable: Boolean(g.femaleTrainerAvailable),
      ladiesHours: g.ladiesHours || '',
      facilities: Array.isArray(g.facilities) ? g.facilities : [],
      image: Array.isArray(g.equipmentImages) && g.equipmentImages.length > 0 ? g.equipmentImages[0] : null
    }));

    const posts = postsRaw.map(p => ({
      _id: p._id,
      id: p._id,
      title: p.title || '',
      tags: Array.isArray(p.tags) ? p.tags : [],
      locationTag: p.locationTag || '',
      authorName: p.authorName || 'Member',
      authorRole: p.authorRole || 'User',
      gymName: p.gymName || '',
      postType: p.postType || 'announcement',
      content: p.content || '',
      mediaUrl: p.mediaUrl || null,
      likesCount: Array.isArray(p.likes) ? p.likes.length : 0,
      commentsCount: Array.isArray(p.comments) ? p.comments.length : 0,
      createdAt: p.createdAt
    }));

    const programs = programsRaw.map(p => ({
      _id: p._id,
      id: p._id,
      title: p.title,
      goal: p.goal || p.category || 'Fitness',
      category: p.category || p.goal || 'Fitness',
      difficulty: p.difficulty || 'Beginner',
      durationWeeks: p.durationWeeks || 4,
      daysPerWeek: p.daysPerWeek || 4,
      equipmentTrack: p.equipmentTrack || 'Full Gym',
      tags: Array.isArray(p.tags) ? p.tags : [],
      createdBy: p.createdBy || 'Certified Fitness Instructor',
      description: p.description || ''
    }));

    return res.json({
      query: rawQuery,
      users,
      gyms,
      posts,
      programs,
      suggestedTags,
      totalCount: users.length + gyms.length + posts.length + programs.length
    });
  } catch (error) {
    console.error('globalSearch error:', error);
    return res.status(500).json({ message: 'Failed to execute global search' });
  }
};

/**
 * @desc    AI-powered natural language search filter parser
 * @route   POST /api/search/ai-parse
 * @access  Public
 */
function buildAppliedChips(parsed) {
  const chips = [];
  if (parsed?.type && parsed.type !== 'all') {
    chips.push({ key: 'type', label: `Category: ${parsed.type}`, value: parsed.type });
  }
  const f = parsed?.filters || {};
  if (f.genderAccess) chips.push({ key: 'genderAccess', label: f.genderAccess === 'women' ? 'Women / Ladies' : 'Co-Ed / Mixed', value: f.genderAccess });
  if (f.femaleTrainer) chips.push({ key: 'femaleTrainer', label: 'Female Trainer', value: true });
  if (f.hasTrainer) chips.push({ key: 'hasTrainer', label: 'Trainer Included', value: true });
  if (f.minPrice || f.maxPrice) chips.push({ key: 'priceRange', label: `Fee: ${f.minPrice || 0}–${f.maxPrice || 'Any'}`, value: { minPrice: f.minPrice || '', maxPrice: f.maxPrice || '' } });
  if (f.area) chips.push({ key: 'area', label: `Area: ${f.area}`, value: f.area });
  if (f.tag) chips.push({ key: 'tag', label: `Tag: ${f.tag}`, value: f.tag });
  if (f.difficulty) chips.push({ key: 'difficulty', label: `Level: ${f.difficulty}`, value: f.difficulty });
  if (f.role) chips.push({ key: 'role', label: `Role: ${f.role}`, value: f.role });
  if (f.postType) chips.push({ key: 'postType', label: `Post: ${f.postType}`, value: f.postType });
  return chips;
}

export const aiParseSearchFilter = async (req, res) => {
  try {
    const prompt = String(req.body?.prompt || '').trim();
    if (!prompt) {
      return res.status(400).json({ message: 'Please enter a search description to parse.' });
    }
    const parsed = await parseNaturalSearchFilter(prompt);
    return res.json({
      ...parsed,
      appliedChips: buildAppliedChips(parsed),
    });
  } catch (error) {
    console.error('aiParseSearchFilter error:', error);
    return res.status(500).json({ message: 'Failed to parse AI search filter' });
  }
};

/**
 * @desc    AI/Database auto-sync for dynamic search filter options
 * @route   POST /api/search/ai-sync-filters
 * @access  Admin / SuperAdmin
 */
export const aiSyncSearchFilters = async (req, res) => {
  try {
    const result = await syncSearchFiltersFromDatabase();
    invalidateSearchOptionCache();
    return res.json(result);
  } catch (error) {
    console.error('aiSyncSearchFilters error:', error);
    return res.status(500).json({ message: 'Failed to sync dynamic search filters' });
  }
};
