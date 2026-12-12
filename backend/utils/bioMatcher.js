/**
 * Dynamic Bio-Matching Evaluator
 * Evaluates trainer-defined dynamic `eligibilityRules` against a user's bio.
 * Zero hardcoded field names: trainers can define any attribute key, operator, and value/range.
 */

function normalizeKey(str) {
  return String(str || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
}

function extractUserBioMap(user) {
  const map = new Map();
  if (!user || typeof user !== 'object') return map;

  const sources = [
    user,
    user.bioData || {},
    user.bioData?.customAttributes || {},
    user.customAttributes || {}
  ];

  for (const src of sources) {
    if (!src || typeof src !== 'object') continue;
    for (const [k, v] of Object.entries(src)) {
      if (v === undefined || v === null || v === '') continue;
      if (typeof v === 'object' && !Array.isArray(v)) continue;
      map.set(normalizeKey(k), v);
    }
  }

  // Common aliases so trainers typing "weight" or "weightkg" or "goal" match user.bioData cleanly
  const bio = user.bioData || {};
  if (bio.weight !== undefined && !map.has('weightkg')) map.set('weightkg', bio.weight);
  if (bio.height !== undefined && !map.has('heightcm')) map.set('heightcm', bio.height);
  if (bio.fitnessGoal !== undefined && !map.has('goal')) map.set('goal', bio.fitnessGoal);

  return map;
}

export function evaluateProgramBioMatch(program, user) {
  const rules = Array.isArray(program?.eligibilityRules) ? program.eligibilityRules : [];
  const bioMap = extractUserBioMap(user);
  const reasons = [];

  if (rules.length === 0) {
    // Also check legacy numeric bounds if present on existing DB programs
    const bio = user?.bioData || {};
    const age = Number(bio.age);
    const weight = Number(bio.weight);
    const heightM = Number(bio.height) > 0 ? Number(bio.height) / 100 : 0;
    const bmi = heightM > 0 && weight > 0 ? weight / (heightM * heightM) : 0;

    if (Number.isFinite(age) && age > 0) {
      if (program?.minAge && age < Number(program.minAge)) reasons.push(`Age (${age}) below min (${program.minAge})`);
      if (program?.maxAge && age > Number(program.maxAge)) reasons.push(`Age (${age}) above max (${program.maxAge})`);
    }
    if (Number.isFinite(weight) && weight > 0) {
      if (program?.minWeightKg && weight < Number(program.minWeightKg)) reasons.push(`Weight (${weight}kg) below min (${program.minWeightKg}kg)`);
      if (program?.maxWeightKg && weight > Number(program.maxWeightKg)) reasons.push(`Weight (${weight}kg) above max (${program.maxWeightKg}kg)`);
    }
    if (bmi > 0) {
      if (program?.minBMI && bmi < Number(program.minBMI)) reasons.push(`BMI (${bmi.toFixed(1)}) below min (${program.minBMI})`);
      if (program?.maxBMI && bmi > Number(program.maxBMI)) reasons.push(`BMI (${bmi.toFixed(1)}) above max (${program.maxBMI})`);
    }
    return { matched: reasons.length === 0, reasons };
  }

  for (const rule of rules) {
    const rawKey = rule.fieldKey || rule.label || '';
    const normKey = normalizeKey(rawKey);
    if (!normKey) continue;

    const label = rule.label || rule.fieldKey;
    const op = rule.operator || 'equals';
    const userVal = bioMap.get(normKey);

    if (userVal === undefined || userVal === null || userVal === '') {
      reasons.push(`Missing "${label}" in your bio`);
      continue;
    }

    if (op === 'range') {
      const num = Number(userVal);
      if (!Number.isFinite(num)) {
        reasons.push(`"${label}" must be a number`);
        continue;
      }
      if (rule.minValue !== undefined && rule.minValue !== null && num < Number(rule.minValue)) {
        reasons.push(`${label} (${num}) is below minimum (${rule.minValue})`);
      } else if (rule.maxValue !== undefined && rule.maxValue !== null && num > Number(rule.maxValue)) {
        reasons.push(`${label} (${num}) is above maximum (${rule.maxValue})`);
      }
    } else if (op === 'equals') {
      const target = String(rule.value || '').trim().toLowerCase();
      if (target && String(userVal).trim().toLowerCase() !== target) {
        reasons.push(`${label} must be "${rule.value}"`);
      }
    } else if (op === 'not_equals') {
      const target = String(rule.value || '').trim().toLowerCase();
      if (target && String(userVal).trim().toLowerCase() === target) {
        reasons.push(`${label} cannot be "${rule.value}"`);
      }
    } else if (op === 'excludes') {
      const forbidden = String(rule.value || '')
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      const userText = Array.isArray(userVal)
        ? userVal.map((v) => String(v).toLowerCase()).join(' ')
        : String(userVal).toLowerCase();
      for (const item of forbidden) {
        if (userText.includes(item)) {
          reasons.push(`${label} excludes "${item}"`);
          break;
        }
      }
    } else if (op === 'includes') {
      const required = String(rule.value || '').trim().toLowerCase();
      const userText = Array.isArray(userVal)
        ? userVal.map((v) => String(v).toLowerCase()).join(' ')
        : String(userVal).toLowerCase();
      if (required && !userText.includes(required)) {
        reasons.push(`${label} requires "${rule.value}"`);
      }
    }
  }

  return {
    matched: reasons.length === 0,
    reasons
  };
}
