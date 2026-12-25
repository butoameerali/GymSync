import Gym from '../../models/Gym.js';
import Post from '../../models/Post.js';
import PreMadePlan from '../../models/PreMadePlan.js';
import SiteContent from '../../models/SiteContent.js';
import { INITIAL_SITE_CONTENT } from '../../data/defaultAppConfig.js';
import { ollamaCoachService } from './ollamaCoachService.js';

export function getDefaultSearchFiltersConfig() {
  const doc = INITIAL_SITE_CONTENT.find((item) => item.key === 'search_filters');
  return JSON.parse(JSON.stringify(doc?.metadata || { aiEnabled: true, categories: [], groups: [] }));
}

export async function getActiveSearchFiltersConfig() {
  try {
    const doc = await SiteContent.findOne({ key: 'search_filters' }).lean();
    if (doc?.metadata && Array.isArray(doc.metadata.groups)) {
      return doc.metadata;
    }
  } catch {
    // Fallback to default config
  }
  return getDefaultSearchFiltersConfig();
}

function smartFallbackParse(prompt, config) {
  const text = String(prompt || '').trim();
  const lower = text.toLowerCase();
  const filters = {};
  let type = 'all';

  // Detect category
  if (/\b(gym|gyms|club|fitness center|membership|fee|ladies gym|co-ed|coed)\b/i.test(lower)) {
    type = 'gyms';
  } else if (/\b(program|programs|workout plan|plan|routine|beginner|intermediate|advanced)\b/i.test(lower)) {
    type = 'programs';
  } else if (/\b(post|posts|reel|reels|transformation|tip|offer|announcement)\b/i.test(lower)) {
    type = 'posts';
  } else if (/\b(user|users|trainer|trainers|coach|instructor|owner|people|member)\b/i.test(lower)) {
    type = 'users';
  }

  // Gender / Gym Access
  if (/\b(women|woman|ladies|female only|girls)\b/i.test(lower)) {
    filters.genderAccess = 'women';
    if (type === 'all') type = 'gyms';
  } else if (/\b(co-ed|coed|mixed|unisex)\b/i.test(lower)) {
    filters.genderAccess = 'coed';
    if (type === 'all') type = 'gyms';
  }

  // Trainer options
  if (/\bfemale trainer|lady trainer|women trainer\b/i.test(lower)) {
    filters.femaleTrainer = true;
    if (type === 'all') type = 'gyms';
  } else if (/\btrainer included|with trainer|personal trainer\b/i.test(lower)) {
    filters.hasTrainer = true;
    if (type === 'all') type = 'gyms';
  }

  // Role
  if (/\bgym owner|owner\b/i.test(lower)) {
    filters.role = 'GymOwner';
    type = 'users';
  } else if (/\binstructor\b/i.test(lower)) {
    filters.role = 'FitnessInstructor';
    type = 'users';
  } else if (/\btrainer|coach\b/i.test(lower) && !filters.femaleTrainer && !filters.hasTrainer) {
    filters.role = 'GymTrainer';
    if (type === 'all') type = 'users';
  }

  // Price extraction (e.g., "under 4000", "below 3000", "max 5000", "2000 to 5000", "6000+")
  const rangeMatch = lower.match(/(\d{3,6})\s*(?:-|to|–)\s*(\d{3,6})/);
  const maxMatch = lower.match(/(?:under|below|less than|max|upto|up to|kam|se kam)\s*(?:rs\.?|pkr)?\s*(\d{3,6})/i);
  const minMatch = lower.match(/(?:above|over|min|minimum|from|zyada)\s*(?:rs\.?|pkr)?\s*(\d{3,6})/i);
  const plusMatch = lower.match(/(\d{3,6})\s*\+/);
  if (rangeMatch) {
    filters.minPrice = rangeMatch[1];
    filters.maxPrice = rangeMatch[2];
    if (type === 'all') type = 'gyms';
  } else {
    if (maxMatch) {
      filters.maxPrice = maxMatch[1];
      if (type === 'all') type = 'gyms';
    }
    if (minMatch) {
      filters.minPrice = minMatch[1];
      if (type === 'all') type = 'gyms';
    } else if (plusMatch) {
      filters.minPrice = plusMatch[1];
      if (type === 'all') type = 'gyms';
    }
  }

  // Difficulty
  if (/\bbeginner\b/i.test(lower)) filters.difficulty = 'Beginner';
  else if (/\bintermediate\b/i.test(lower)) filters.difficulty = 'Intermediate';
  else if (/\badvanced\b/i.test(lower)) filters.difficulty = 'Advanced';

  // Post type
  const postTypes = ['workout', 'cardio', 'strength', 'nutrition', 'transformation', 'tip', 'offer', 'announcement'];
  for (const pt of postTypes) {
    if (new RegExp(`\\b${pt}\\b`, 'i').test(lower) && type === 'posts') {
      filters.postType = pt;
      break;
    }
  }

  // Match against dynamic groups (area & tag options from config)
  const groups = Array.isArray(config?.groups) ? config.groups : [];
  for (const grp of groups) {
    if (!grp.enabled || !Array.isArray(grp.options)) continue;
    for (const opt of grp.options) {
      const label = typeof opt === 'string' ? opt : opt?.label;
      const val = typeof opt === 'string' ? opt : (opt?.value ?? opt?.label);
      if (!label || !val) continue;
      if (lower.includes(String(label).toLowerCase()) || lower.includes(String(val).toLowerCase())) {
        if (grp.id === 'area' && !filters.area) filters.area = String(val);
        else if (grp.id === 'tag' && !filters.tag) filters.tag = String(val);
      }
    }
  }

  // Build residual clean search query if no structured filters matched, or keep core subject
  const hasFilters = Object.keys(filters).length > 0;
  const query = hasFilters ? '' : text;

  const summaryParts = [];
  if (type !== 'all') summaryParts.push(`Category: ${type}`);
  if (filters.genderAccess) summaryParts.push(`Access: ${filters.genderAccess}`);
  if (filters.femaleTrainer) summaryParts.push('Female Trainer');
  if (filters.hasTrainer) summaryParts.push('Trainer Included');
  if (filters.minPrice || filters.maxPrice) summaryParts.push(`Fee: ${filters.minPrice || 0}–${filters.maxPrice || 'Any'}`);
  if (filters.area) summaryParts.push(`Area: ${filters.area}`);
  if (filters.tag) summaryParts.push(`Tag: ${filters.tag}`);
  if (filters.difficulty) summaryParts.push(`Level: ${filters.difficulty}`);
  if (filters.role) summaryParts.push(`Role: ${filters.role}`);
  if (filters.postType) summaryParts.push(`Post: ${filters.postType}`);

  return {
    type,
    query,
    filters,
    source: 'smart-nlp',
    summary: summaryParts.length ? summaryParts.join(' • ') : `Searching for "${text}"`,
  };
}

export async function parseNaturalSearchFilter(prompt) {
  const config = await getActiveSearchFiltersConfig();
  const cleanPrompt = String(prompt || '').trim();
  if (!cleanPrompt) {
    return { type: 'all', query: '', filters: {}, source: 'empty', summary: '' };
  }

  // Try Ollama AI if enabled and reachable within 3.5s
  if (ollamaCoachService.isEnabled()) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const areaOpts = config.groups?.find((g) => g.id === 'area')?.options || [];
      const tagOpts = config.groups?.find((g) => g.id === 'tag')?.options || [];
      const systemMsg = [
        'You convert a fitness search query into JSON filters for GymSync.',
        'Return ONLY valid JSON with keys: type ("all"|"users"|"gyms"|"posts"|"programs"), query (string, residual name/keyword or ""), filters (object).',
        'Allowed filters keys: genderAccess ("women"|"coed"|""), femaleTrainer (boolean), hasTrainer (boolean), minPrice (string), maxPrice (string), area (string), tag (string), postType (string), difficulty ("Beginner"|"Intermediate"|"Advanced"|""), role ("User"|"GymTrainer"|"FitnessInstructor"|"GymOwner"|"").',
        `Known areas: ${JSON.stringify(areaOpts.slice(0, 12))}. Known tags: ${JSON.stringify(tagOpts.slice(0, 12))}.`
      ].join(' ');

      const chatUrl = ollamaCoachService.getChatUrl();
      const response = await fetch(chatUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model: process.env.OLLAMA_MODEL || 'qwen2.5:7b',
          stream: false,
          format: 'json',
          messages: [
            { role: 'system', content: systemMsg },
            { role: 'user', content: cleanPrompt }
          ],
          options: { temperature: 0.1 }
        })
      });
      clearTimeout(timeout);

      if (response.ok) {
        const data = await response.json();
        const raw = data?.message?.content || '';
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          const allowedTypes = new Set(['all', 'users', 'gyms', 'posts', 'programs']);
          const type = allowedTypes.has(parsed.type) ? parsed.type : 'all';
          const filters = parsed.filters && typeof parsed.filters === 'object' ? parsed.filters : {};
          return {
            type,
            query: typeof parsed.query === 'string' ? parsed.query : '',
            filters,
            source: 'ai',
            summary: `AI matched (${type})`
          };
        }
      }
    } catch {
      // Fall through cleanly to deterministic smart NLP parser
    }
  }

  return smartFallbackParse(cleanPrompt, config);
}

export async function syncSearchFiltersFromDatabase() {
  const existing = await getActiveSearchFiltersConfig();

  const [gyms, posts, plans] = await Promise.all([
    Gym.find({ approvalStatus: 'Approved', isOnline: true })
      .select('city location facilities monthlyFee')
      .limit(100)
      .lean(),
    Post.find({ isModerated: { $ne: true } })
      .select('tags postType locationTag')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean(),
    PreMadePlan.find({})
      .select('difficulty goal tags')
      .limit(80)
      .lean(),
  ]);

  // Count frequencies for smart top-N selection
  const areaCounts = new Map();
  const tagCounts = new Map();
  const fees = [];

  const bump = (map, raw) => {
    const val = String(raw || '').trim();
    if (!val || val.length > 32 || val.toLowerCase() === 'location pending') return;
    map.set(val, (map.get(val) || 0) + 1);
  };

  gyms.forEach((g) => {
    bump(areaCounts, g.city);
    bump(areaCounts, g.location);
    (g.facilities || []).forEach((f) => bump(tagCounts, f));
    if (typeof g.monthlyFee === 'number' && g.monthlyFee > 0) fees.push(g.monthlyFee);
  });

  posts.forEach((p) => {
    bump(areaCounts, p.locationTag);
    (p.tags || []).forEach((t) => bump(tagCounts, t));
  });

  plans.forEach((pl) => {
    (pl.tags || []).forEach((t) => bump(tagCounts, t));
  });

  const topAreas = Array.from(areaCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([k]) => k);

  const topTags = Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([k]) => k);

  const updatedGroups = (existing.groups || []).map((grp) => {
    if (grp.id === 'area' && topAreas.length > 0) {
      const merged = Array.from(new Set([...topAreas, ...(grp.options || [])])).slice(0, 12);
      return { ...grp, options: merged };
    }
    if (grp.id === 'tag' && topTags.length > 0) {
      const merged = Array.from(new Set([...topTags, ...(grp.options || [])])).slice(0, 14);
      return { ...grp, options: merged };
    }
    return grp;
  });

  const nextConfig = {
    ...existing,
    lastAiSyncAt: new Date().toISOString(),
    groups: updatedGroups,
  };

  await SiteContent.findOneAndUpdate(
    { key: 'search_filters' },
    {
      $set: {
        key: 'search_filters',
        title: 'Dynamic Search Filters',
        intro: 'Admin-managed & AI-syncable search categories and filter groups.',
        metadata: nextConfig,
      },
    },
    { new: true, upsert: true }
  );

  return {
    config: nextConfig,
    stats: {
      gymsScanned: gyms.length,
      postsScanned: posts.length,
      plansScanned: plans.length,
      areasDiscovered: topAreas.length,
      tagsDiscovered: topTags.length,
    },
  };
}
