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
import PendingSignup from '../models/PendingSignup.js';

export const ROLE_MODEL_MAP = {
  User,
  GymOwner,
  GymTrainer,
  FitnessInstructor,
  StoreManager,
  ComplaintModerator,
  Admin,
  SuperAdmin,
};

export const NON_ADMIN_ROLES = [
  'User',
  'GymOwner',
  'GymTrainer',
  'FitnessInstructor',
  'StoreManager',
  'ComplaintModerator',
];

export const ADMIN_ROLES = ['SuperAdmin', 'Admin'];
export const OPS_PORTAL_ROLES = ['SuperAdmin', 'Admin', 'ComplaintModerator', 'FitnessInstructor', 'StoreManager'];
export const PUBLIC_SELF_ROLES = ['User', 'GymOwner'];

export const ROLE_ALIASES = {
  user: 'User',
  gymowner: 'GymOwner',
  gym_owner: 'GymOwner',
  gymtrainer: 'GymTrainer',
  gym_trainer: 'GymTrainer',
  fitnessinstructor: 'FitnessInstructor',
  fitness_instructor: 'FitnessInstructor',
  fitnesstrainer: 'FitnessInstructor',
  fitness_trainer: 'FitnessInstructor',
  storemanager: 'StoreManager',
  store_manager: 'StoreManager',
  complaintmoderator: 'ComplaintModerator',
  complaint_moderator: 'ComplaintModerator',
  admin: 'Admin',
  superadmin: 'SuperAdmin',
  super_admin: 'SuperAdmin',
};

export function normalizeRole(role) {
  if (!role || typeof role !== 'string') return null;
  const cleaned = role.trim().toLowerCase().replace(/\s+/g, '');
  return ROLE_ALIASES[cleaned] || null;
}

export function getModelByRole(role) {
  const normalized = normalizeRole(role) || role;
  return ROLE_MODEL_MAP[normalized] || User;
}

export function getModelsForRoles(roles = null, { includeAdmin = false } = {}) {
  if (Array.isArray(roles) && roles.length > 0) {
    const seen = new Set();
    const models = [];
    for (const r of roles) {
      const norm = normalizeRole(r);
      if (norm && !seen.has(norm)) {
        seen.add(norm);
        models.push(ROLE_MODEL_MAP[norm]);
      }
    }
    return models;
  }
  const targetRoles = includeAdmin ? Object.keys(ROLE_MODEL_MAP) : NON_ADMIN_ROLES;
  return targetRoles.map((r) => ROLE_MODEL_MAP[r]);
}

export async function findAccountById(id, { select = null, includeAdmin = true, roleHint = null } = {}) {
  if (!id) return null;

  if (roleHint) {
    const HintModel = getModelByRole(roleHint);
    let q = HintModel.findById(id);
    if (select) q = q.select(select);
    const doc = await q;
    if (doc) return doc;
  }

  const orderedRoles = includeAdmin
    ? ['User', 'GymOwner', 'GymTrainer', 'FitnessInstructor', 'StoreManager', 'ComplaintModerator', 'Admin', 'SuperAdmin']
    : NON_ADMIN_ROLES;

  const remainingRoles = orderedRoles.filter(
    (r) => !(roleHint && normalizeRole(roleHint) === r)
  );
  const docs = await Promise.all(
    remainingRoles.map((r) => {
      let q = ROLE_MODEL_MAP[r].findById(id);
      if (select) q = q.select(select);
      return q;
    })
  );
  return docs.find(Boolean) || null;
}

export async function findAccountsByIds(ids, { select = null, includeAdmin = false, lean = true } = {}) {
  const uniqueIds = [...new Set((ids || []).filter(Boolean).map((id) => String(id)))];
  const map = new Map();
  if (uniqueIds.length === 0) return map;

  const models = getModelsForRoles(null, { includeAdmin });
  const results = await Promise.all(
    models.map((Model) => {
      let q = Model.find({ _id: { $in: uniqueIds } });
      if (select) q = q.select(select);
      if (lean) q = q.lean();
      return q;
    })
  );

  for (const docs of results) {
    for (const doc of docs) {
      map.set(String(doc._id), doc);
    }
  }
  return map;
}

export async function findAccountByEmailAndRole(email, role) {
  if (!email) return null;
  const normalizedEmail = String(email).trim().toLowerCase();
  const Model = getModelByRole(role);
  return Model.findOne({ email: normalizedEmail });
}

export async function findAccountsByEmail(email, { includeAdmin = false, roles = null } = {}) {
  if (!email) return [];
  const normalizedEmail = String(email).trim().toLowerCase();
  const models = getModelsForRoles(roles, { includeAdmin });
  const results = await Promise.all(
    models.map((Model) => Model.findOne({ email: normalizedEmail }))
  );
  return results.filter(Boolean);
}

export async function findAccountByName(name, { select = null, includeAdmin = false, lean = true } = {}) {
  if (!name) return null;
  const trimmed = String(name).trim();
  const models = getModelsForRoles(null, { includeAdmin });
  const docs = await Promise.all(
    models.map((Model) => {
      let q = Model.findOne({ name: trimmed }).collation({ locale: 'en', strength: 2 });
      if (select) q = q.select(select);
      if (lean) q = q.lean();
      return q;
    })
  );
  return docs.find(Boolean) || null;
}

export async function findAllAccounts(filter = {}, { includeAdmin = false, roles = null, select = '-password', sort = { createdAt: -1 }, lean = false, limit = 0 } = {}) {
  const models = getModelsForRoles(roles, { includeAdmin });
  const results = await Promise.all(
    models.map((Model) => {
      let q = Model.find(filter);
      if (select) q = q.select(select);
      if (sort) q = q.sort(sort);
      if (limit > 0) q = q.limit(limit);
      if (lean) q = q.lean();
      return q;
    })
  );
  const merged = results.flat();
  if (sort && sort.createdAt) {
    const dir = sort.createdAt === 1 ? 1 : -1;
    merged.sort((a, b) => dir * ((new Date(a.createdAt || 0)).getTime() - (new Date(b.createdAt || 0)).getTime()));
  }
  return limit > 0 ? merged.slice(0, limit) : merged;
}

export async function countAccounts(filter = {}, { includeAdmin = false, roles = null } = {}) {
  const models = getModelsForRoles(roles, { includeAdmin });
  const counts = await Promise.all(models.map((Model) => Model.countDocuments(filter)));
  return counts.reduce((sum, n) => sum + n, 0);
}

export async function deleteAllPanelAccounts() {
  const models = Object.values(ROLE_MODEL_MAP);
  const summary = {};
  for (const Model of models) {
    const res = await Model.deleteMany({});
    summary[Model.collection.collectionName] = res.deletedCount || 0;
  }
  const pendingRes = await PendingSignup.deleteMany({});
  summary[PendingSignup.collection.collectionName] = pendingRes.deletedCount || 0;
  return summary;
}
