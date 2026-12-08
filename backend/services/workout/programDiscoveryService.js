import PreMadePlan from '../../models/PreMadePlan.js';
import InstructorRequest from '../../models/InstructorRequest.js';
import Notification from '../../models/Notification.js';
import User from '../../models/User.js';
import { expandTemplateWeeks } from '../weightLoss/weightLossTemplates.js';
import { escapeRegex } from '../../utils/validation.js';

const DISCOVERY_ASK_MARKER = 'tell me what you want and i will check our certified fitness trainer library';

const FILLER_WORDS = new Set([
  'the', 'and', 'for', 'with', 'this', 'that', 'from', 'have', 'what', 'when',
  'where', 'which', 'who', 'whom', 'whose', 'why', 'how', 'all', 'any', 'both',
  'each', 'few', 'more', 'most', 'other', 'some', 'such', 'than', 'too', 'very',
  'can', 'will', 'just', 'should', 'now', 'kal', 'aaj', 'hai', 'hain', 'mujhe',
  'chahiye', 'mera', 'meri', 'karo', 'batao', 'bata', 'dena', 'karna', 'mein',
  'par', 'koi', 'acha', 'kuch', 'give', 'need', 'want', 'find', 'search', 'look',
  'looking', 'recommend', 'suggest', 'suggestion', 'please', 'help', 'assist',
  'assistance', 'program', 'programs', 'fitness', 'workout', 'workouts', 'routine',
  'routines', 'plan', 'plans', 'able', 'unable', 'cant', 'cannot', 'not', 'find',
  'available', 'right', 'trainer', 'trainers', 'days', 'day', 'week', 'weeks',
  'month', 'months', 'make', 'build', 'create', 'show', 'about', 'like', 'into',
  'only', 'goal', 'goals', 'take', 'ask', 'explain', 'something', 'good', 'best'
]);

const GOAL_SYNONYMS = [
  { canonical: 'Weight Loss', patterns: [/weight\s*loss|fat\s*loss|lose\s*weight|burn\s*fat|slim|shred|cutting|lean/i] },
  { canonical: 'Muscle Building', patterns: [/muscle|hypertrophy|bulk|bulking|bodybuilding|gain\s*size|lean\s*mass/i] },
  { canonical: 'Strength', patterns: [/strength|powerlifting|strong|heavy\s*lift|1rm/i] },
  { canonical: 'Stamina', patterns: [/stamina|endurance|cardio|conditioning|hiit|running|marathon/i] },
  { canonical: 'Flexibility', patterns: [/flexibility|mobility|stretch|yoga|pilates/i] }
];

export const extractProgramSearchIntent = (rawMessage = '', history = []) => {
  const raw = String(rawMessage || '').trim();
  const lastAssistantMsg = [...(history || [])]
    .reverse()
    .find(m => m.role === 'assistant' || m.sender === 'other' || m.sender === 'assistant');
  const lastPrompt = String(lastAssistantMsg?.content || lastAssistantMsg?.text || '').toLowerCase();

  const wasAskedToExplain =
    lastPrompt.includes(DISCOVERY_ASK_MARKER) ||
    lastPrompt.includes('explain what you are looking for');

  const rawTokens = raw
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(w => w.length >= 3 && !FILLER_WORDS.has(w) && !/^\d+$/.test(w));

  const domainTokens = [...new Set(rawTokens)];

  let extractedGoal = '';
  for (const g of GOAL_SYNONYMS) {
    if (g.patterns.some(rx => rx.test(raw))) {
      extractedGoal = g.canonical;
      break;
    }
  }

  let extractedEquipment = '';
  if (/home|bodyweight|no equipment/i.test(raw)) extractedEquipment = 'Home';
  else if (/dumbbell/i.test(raw)) extractedEquipment = 'Dumbbells';
  else if (/full gym|gym|barbell|machine/i.test(raw)) extractedEquipment = 'Full Gym';

  const hasExplanation = wasAskedToExplain
    ? raw.length >= 3
    : (domainTokens.length > 0 || Boolean(extractedGoal));

  const topicSummary = raw.replace(/\b(?:please|find|search|for me|recommend|suggest|a fitness program|fitness program|workout program|program)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120) || extractedGoal || domainTokens.join(' ') || raw.slice(0, 100);

  return {
    wasAskedToExplain,
    hasExplanation,
    domainTokens,
    extractedGoal,
    extractedEquipment,
    topicSummary: topicSummary.length >= 3 ? topicSummary : raw.slice(0, 100)
  };
};

export const isProgramDiscoveryTurn = (rawMessage = '', history = []) => {
  const raw = String(rawMessage || '').trim();
  if (!raw || raw.startsWith('/')) return false;

  // Never intercept workout buddy, diet/meal, food logs, injury, swap, or coaching clarification flows
  if (/\b(?:buddy|partner|spotter|diet\s*plan|meal\s*plan|food|calorie|calories|swap|replace|substitute|pain|injury|hurt|missed|miss\s+workout)\b/i.test(raw)) {
    return false;
  }

  const intentInfo = extractProgramSearchIntent(raw, history);
  if (intentInfo.wasAskedToExplain) {
    // Allow user to pivot cleanly if they explicitly ask non-program questions
    return !/\b(?:today'?s workout|my stats|gym timing|complaint|ticket)\b/i.test(raw);
  }

  const explicitlyFindingProgram =
    /(?:find|search|look(?:ing)?\s*for|not\s*able\s*to\s*find|unable\s*to\s*find|can't\s*find|cannot\s*find|assist.*find|recommend|suggest)\b.*?\b(?:fitness\s*)?(?:program|programs|routine)\b/i.test(raw) ||
    /\b(?:program)\s+(?:for\s+me|chahiye|dhund|dhoond|not\s+found|available)\b/i.test(raw);

  return explicitlyFindingProgram;
};

export const searchStrictPrograms = async ({
  domainTokens = [],
  extractedGoal = '',
  extractedEquipment = '',
  limit = 4
} = {}) => {
  const candidates = await PreMadePlan.find({
    type: { $in: ['Workout', 'workout'] },
    status: 'published'
  })
    .sort({ createdAt: -1 })
    .limit(80)
    .lean();

  if (!candidates || candidates.length === 0) return [];

  const scored = [];
  for (const p of candidates) {
    const dayText = (p.weeks || [])
      .flatMap(w => w.days || [])
      .map(d => `${d.focus || ''} ${d.title || ''} ${(d.exercises || []).map(e => e.name || '').join(' ')}`)
      .join(' ');

    const haystack = [
      p.title,
      p.goal,
      p.category,
      p.description,
      p.equipmentTrack,
      p.targetAudience,
      p.createdBy,
      ...(Array.isArray(p.sportTags) ? p.sportTags : []),
      ...(Array.isArray(p.fitnessGoals) ? p.fitnessGoals : []),
      ...(Array.isArray(p.tags) ? p.tags : []),
      ...(Array.isArray(p.equipmentRequired) ? p.equipmentRequired : []),
      dayText
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    let tokenHits = 0;
    for (const token of domainTokens) {
      const rx = new RegExp(escapeRegex(token), 'i');
      if (rx.test(haystack)) {
        tokenHits++;
      }
    }

    const goalMatch = Boolean(
      extractedGoal && (
        (p.goal || '').toLowerCase().includes(extractedGoal.toLowerCase()) ||
        (p.category || '').toLowerCase().includes(extractedGoal.toLowerCase()) ||
        (p.title || '').toLowerCase().includes(extractedGoal.toLowerCase())
      )
    );

    const equipMatch = Boolean(
      extractedEquipment && (
        (p.equipmentTrack || '').toLowerCase().includes(extractedEquipment.toLowerCase()) ||
        (p.equipmentRequired || []).some(e => e.toLowerCase().includes(extractedEquipment.toLowerCase()))
      )
    );

    // Must genuinely match user's specific domain terms or explicit goal
    const requiredMinHits = domainTokens.length >= 2 ? Math.ceil(domainTokens.length * 0.5) : 1;
    const isGenuineMatch =
      (domainTokens.length > 0 && tokenHits >= requiredMinHits) ||
      (domainTokens.length === 0 && goalMatch);

    if (!isGenuineMatch) continue;

    const score = tokenHits * 25 + (goalMatch ? 20 : 0) + (equipMatch ? 10 : 0);
    scored.push({
      _id: p._id,
      id: p._id,
      title: p.title,
      goal: p.goal || p.category || 'Fitness',
      category: p.category || p.goal || 'Fitness',
      difficulty: p.difficulty || 'Beginner',
      durationWeeks: p.durationWeeks || 4,
      daysPerWeek: p.daysPerWeek || 4,
      equipmentTrack: p.equipmentTrack || 'Full Gym',
      instructor: p.createdBy || 'Certified Fitness Instructor',
      description: p.description || '',
      weeks: (p.weeks && p.weeks.length < (p.durationWeeks || 4))
        ? expandTemplateWeeks(p.weeks, p.durationWeeks || 4)
        : (p.weeks || []),
      sourceType: 'instructor_program',
      sourceId: String(p._id),
      sourceTitle: p.title,
      sourceAttribution: {
        sourceType: 'instructor_program',
        sourceId: String(p._id),
        sourceTitle: p.title,
        instructor: p.createdBy || 'Certified Fitness Instructor'
      },
      matchScore: score
    });
  }

  return scored.sort((a, b) => b.matchScore - a.matchScore).slice(0, limit);
};

export const forwardProgramSuggestionToInstructors = async ({
  userId = null,
  userName = 'Trainee',
  topicSummary = '',
  explanationText = '',
  bioContext = {}
} = {}) => {
  const cleanSummary = String(topicSummary || explanationText || 'Custom Fitness Program Request')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);

  const topicTitle = `User Program Suggestion: ${cleanSummary}`.slice(0, 150);

  // Prevent duplicate identical submissions in a 24-hour window
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const existingFilter = {
    status: { $in: ['Pending', 'In Progress'] },
    topic: new RegExp(`^${escapeRegex(topicTitle)}$`, 'i'),
    createdAt: { $gte: cutoff }
  };
  if (userId) {
    existingFilter.fromId = userId;
  } else {
    existingFilter.from = userName;
  }

  const existing = await InstructorRequest.findOne(existingFilter);
  if (existing) {
    return { request: existing, notifiedCount: 0, alreadySubmitted: true };
  }

  const profileBits = [
    bioContext.primaryGoal ? `Goal: ${bioContext.primaryGoal}` : '',
    bioContext.fitnessLevel ? `Level: ${bioContext.fitnessLevel}` : '',
    bioContext.equipmentAccess ? `Equipment: ${bioContext.equipmentAccess}` : '',
    bioContext.trainingDaysPerWeek ? `Days/Wk: ${bioContext.trainingDaysPerWeek}` : ''
  ].filter(Boolean).join(' | ');

  const fullDescription = [
    `Member "${userName}" requested a fitness program that is not currently available in the catalog.`,
    explanationText ? `User explanation: "${explanationText.trim().slice(0, 400)}"` : '',
    profileBits ? `Profile context: ${profileBits}` : ''
  ]
    .filter(Boolean)
    .join('\n');

  const requestDoc = await InstructorRequest.create({
    from: userName || 'GymSync Member',
    ...(userId ? { fromId: userId } : {}),
    topic: topicTitle,
    title: cleanSummary,
    description: fullDescription,
    priority: 'Medium',
    assignedTo: 'All',
    status: 'Pending'
  });

  // Notify active Fitness Instructors so they see it in their notifications & Requests tab
  let notifiedCount = 0;
  try {
    const instructors = await User.find({
      role: 'FitnessInstructor',
      isDeleted: { $ne: true },
      isBanned: { $ne: true }
    })
      .select('_id name')
      .lean();

    if (instructors.length > 0) {
      const notifDocs = instructors.map(inst => ({
        userId: String(inst._id),
        recipientId: inst._id,
        senderId: userId || null,
        type: 'system',
        title: 'New User Program Suggestion',
        message: `${userName || 'A member'} asked for "${cleanSummary}", which isn't available yet. Review in Requests & Tasks to create this program.`,
        link: '/fitness-instructor',
        relatedId: String(requestDoc._id),
        sender: userName || 'GymSync Member',
        eventKey: `prog_req:${requestDoc._id}:${inst._id}`
      }));
      await Notification.insertMany(notifDocs, { ordered: false }).catch(() => {});
      notifiedCount = instructors.length;
    }
  } catch (notifErr) {
    console.warn('Instructor notification warning:', notifErr.message);
  }

  return { request: requestDoc, notifiedCount, alreadySubmitted: false };
};

export default {
  DISCOVERY_ASK_MARKER,
  extractProgramSearchIntent,
  isProgramDiscoveryTurn,
  searchStrictPrograms,
  forwardProgramSuggestionToInstructors
};
