import CardTheme from '../models/CardTheme.js';
import SiteContent from '../models/SiteContent.js';
import RoleConfig from '../models/RoleConfig.js';
import { logAuditTrail } from '../middleware/securityMiddleware.js';
import { getDefaultSearchFiltersConfig } from '../services/ai/searchFilterAI.js';
import { invalidateSearchOptionCache } from './searchController.js';
import {
  INITIAL_CARD_THEMES,
  INITIAL_SITE_CONTENT,
  INITIAL_ROLE_CONFIGS,
} from '../data/defaultAppConfig.js';

const KEY_PATTERN = /^[a-z0-9_-]{2,64}$/i;
const ALLOWED_ROLES = new Set([
  'SuperAdmin',
  'Admin',
  'ComplaintModerator',
  'GymOwner',
  'GymTrainer',
  'FitnessInstructor',
  'StoreManager',
  'User',
  'Guest',
]);

const CARD_THEME_ALLOWED_FIELDS = [
  'name',
  'swatch',
  'accent',
  'accentDark',
  'text',
  'subText',
  'surfaceGradient',
  'surfaceBg',
  'surfaceSecondary',
  'borderColor',
  'pillBg',
  'pillText',
  'tileBg',
  'tileBorder',
  'btnBg',
  'btnText',
  'photoFrameBg',
  'photoBg',
  'isDark',
  'isActive',
  'order',
];

let seedPromise = null;

function pickAllowedFields(source, allowedFields) {
  const result = {};
  for (const field of allowedFields) {
    if (Object.prototype.hasOwnProperty.call(source, field) && source[field] !== undefined) {
      result[field] = source[field];
    }
  }
  return result;
}

export async function seedDefaultAppConfigsIfMissing(force = false) {
  if (seedPromise && !force) {
    return seedPromise;
  }

  seedPromise = (async () => {
    try {
      await Promise.all([
        CardTheme.bulkWrite(
          INITIAL_CARD_THEMES.map((theme) => ({
            updateOne: { filter: { id: theme.id }, update: { $setOnInsert: theme }, upsert: true },
          })),
          { ordered: false }
        ),
        SiteContent.bulkWrite(
          INITIAL_SITE_CONTENT.map((doc) => ({
            updateOne: { filter: { key: doc.key }, update: { $setOnInsert: doc }, upsert: true },
          })),
          { ordered: false }
        ),
        RoleConfig.bulkWrite(
          INITIAL_ROLE_CONFIGS.map((config) => ({
            updateOne: { filter: { role: config.role }, update: { $setOnInsert: config }, upsert: true },
          })),
          { ordered: false }
        ),
      ]);
    } catch (err) {
      seedPromise = null;
      console.warn('AppConfig seed skipped:', err.message);
    }
  })();

  return seedPromise;
}

export const getBootstrapConfig = async (req, res) => {
  try {
    await seedDefaultAppConfigsIfMissing();
    const [cardThemes, siteDocs, roleDocs] = await Promise.all([
      CardTheme.find({ isActive: true }).sort({ order: 1, name: 1 }).lean(),
      SiteContent.find({
        key: {
          $in: [
            'master_options',
            'feature_flags',
            'fitness_rules',
            'social_config',
            'certificate_template',
            'form_schemas',
            'system_contacts',
            'search_filters',
          ],
        },
      }).lean(),
      RoleConfig.find({ isActive: true }).lean(),
    ]);

    const siteMap = {};
    for (const doc of siteDocs) {
      siteMap[doc.key] = doc;
    }

    const roleConfigs = {};
    for (const doc of roleDocs) {
      roleConfigs[doc.role] = {
        navigation: doc.navigation || [],
        permissions: doc.permissions || {},
      };
    }

    res.json({
      cardThemes,
      masterOptions: siteMap.master_options?.metadata || {},
      featureFlags: siteMap.feature_flags?.metadata || {},
      fitnessRules: siteMap.fitness_rules?.metadata || {},
      socialConfig: siteMap.social_config?.metadata || {},
      formSchemas: siteMap.form_schemas?.metadata || {},
      systemContacts: siteMap.system_contacts?.metadata?.contacts || [],
      certificateTemplate: siteMap.certificate_template?.metadata || {},
      searchFilters: siteMap.search_filters?.metadata || getDefaultSearchFiltersConfig(),
      roleConfigs,
    });
  } catch (err) {
    console.error('getBootstrapConfig error:', err);
    res.status(500).json({ message: 'Failed to load app config' });
  }
};

export const getCardThemes = async (req, res) => {
  try {
    await seedDefaultAppConfigsIfMissing();
    const themes = await CardTheme.find({ isActive: true }).sort({ order: 1, name: 1 }).lean();
    res.json(themes);
  } catch (err) {
    console.error('getCardThemes error:', err);
    res.status(500).json({ message: 'Failed to load card themes' });
  }
};

export const upsertCardTheme = async (req, res) => {
  try {
    const rawId = req.params.id || req.body?.id;
    const id = typeof rawId === 'string' ? rawId.trim() : '';
    if (!id || !KEY_PATTERN.test(id)) {
      return res.status(400).json({ message: 'Valid theme id is required (2-64 alphanumeric, _ or - characters)' });
    }

    const safePayload = pickAllowedFields(req.body || {}, CARD_THEME_ALLOWED_FIELDS);
    if (Object.keys(safePayload).length === 0) {
      return res.status(400).json({ message: 'No valid card theme fields provided' });
    }

    const theme = await CardTheme.findOneAndUpdate(
      { id },
      { $set: { ...safePayload, id } },
      { new: true, upsert: true, runValidators: true }
    ).lean();

    await logAuditTrail(
      req.user?._id?.toString() || req.user?.name || 'Admin',
      req.user?.role || 'Admin',
      'UPSERT_CARD_THEME',
      `CardTheme:${id}`,
      `Updated card theme ${id}`,
      req
    );

    res.json(theme);
  } catch (err) {
    console.error('upsertCardTheme error:', err);
    res.status(500).json({ message: 'Failed to save card theme' });
  }
};

export const deleteCardTheme = async (req, res) => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!id || !KEY_PATTERN.test(id)) {
      return res.status(400).json({ message: 'Valid theme id is required' });
    }

    const deleted = await CardTheme.findOneAndDelete({ id });
    if (!deleted) return res.status(404).json({ message: 'Theme not found' });

    await logAuditTrail(
      req.user?._id?.toString() || req.user?.name || 'Admin',
      req.user?.role || 'Admin',
      'DELETE_CARD_THEME',
      `CardTheme:${id}`,
      `Deleted card theme ${id}`,
      req
    );

    res.json({ message: 'Theme deleted', id });
  } catch (err) {
    console.error('deleteCardTheme error:', err);
    res.status(500).json({ message: 'Failed to delete card theme' });
  }
};

export const getSiteContent = async (req, res) => {
  try {
    const key = typeof req.params.key === 'string' ? req.params.key.trim() : '';
    if (!key || !KEY_PATTERN.test(key)) {
      return res.status(400).json({ message: 'Valid content key is required' });
    }
    await seedDefaultAppConfigsIfMissing();
    const doc = await SiteContent.findOne({ key }).lean();
    if (!doc) return res.status(404).json({ message: 'Content not found' });
    res.json(doc);
  } catch (err) {
    console.error('getSiteContent error:', err);
    res.status(500).json({ message: 'Failed to load site content' });
  }
};

export const upsertSiteContent = async (req, res) => {
  try {
    const key = typeof req.params.key === 'string' ? req.params.key.trim() : '';
    if (!key || !KEY_PATTERN.test(key)) {
      return res.status(400).json({ message: 'Valid content key is required (2-64 alphanumeric, _ or - characters)' });
    }

    const body = req.body || {};
    const updateFields = {
      key,
      updatedBy: req.user?.name || req.user?.email || 'admin',
    };

    if (body.title !== undefined) updateFields.title = String(body.title);
    if (body.intro !== undefined) updateFields.intro = String(body.intro);

    if (body.sections !== undefined) {
      if (!Array.isArray(body.sections)) {
        return res.status(400).json({ message: 'sections must be an array of { heading, body }' });
      }
      updateFields.sections = body.sections.map((s) => ({
        heading: String(s?.heading || '').trim(),
        body: String(s?.body || '').trim(),
      }));
    }

    if (body.metadata !== undefined) {
      if (typeof body.metadata !== 'object' || body.metadata === null || Array.isArray(body.metadata)) {
        return res.status(400).json({ message: 'metadata must be a JSON object' });
      }
      updateFields.metadata = body.metadata;
    }

    const doc = await SiteContent.findOneAndUpdate(
      { key },
      { $set: updateFields },
      { new: true, upsert: true, runValidators: true }
    ).lean();

    await logAuditTrail(
      req.user?._id?.toString() || req.user?.name || 'Admin',
      req.user?.role || 'Admin',
      'UPSERT_SITE_CONTENT',
      `SiteContent:${key}`,
      `Updated site content key ${key}`,
      req
    );

    if (key === 'master_options' || key === 'search_filters') {
      invalidateSearchOptionCache();
    }

    res.json(doc);
  } catch (err) {
    console.error('upsertSiteContent error:', err);
    res.status(500).json({ message: 'Failed to save site content' });
  }
};

export const getRoleConfigs = async (req, res) => {
  try {
    await seedDefaultAppConfigsIfMissing();
    const docs = await RoleConfig.find({ isActive: true }).lean();
    res.json(docs);
  } catch (err) {
    console.error('getRoleConfigs error:', err);
    res.status(500).json({ message: 'Failed to load role configs' });
  }
};

export const upsertRoleConfig = async (req, res) => {
  try {
    const role = typeof req.params.role === 'string' ? req.params.role.trim() : '';
    if (!ALLOWED_ROLES.has(role)) {
      return res.status(400).json({ message: `Invalid role. Allowed roles: ${Array.from(ALLOWED_ROLES).join(', ')}` });
    }

    const body = req.body || {};
    const updateFields = { role };

    if (body.navigation !== undefined) {
      if (!Array.isArray(body.navigation)) {
        return res.status(400).json({ message: 'navigation must be an array of { id, label, icon }' });
      }
      updateFields.navigation = body.navigation.map((item) => ({
        id: String(item?.id || '').trim(),
        label: String(item?.label || '').trim(),
        icon: String(item?.icon || 'Circle').trim(),
      }));
    }

    if (body.permissions !== undefined) {
      if (typeof body.permissions !== 'object' || body.permissions === null || Array.isArray(body.permissions)) {
        return res.status(400).json({ message: 'permissions must be a JSON object' });
      }
      updateFields.permissions = body.permissions;
    }

    if (body.isActive !== undefined) {
      updateFields.isActive = Boolean(body.isActive);
    }

    const doc = await RoleConfig.findOneAndUpdate(
      { role },
      { $set: updateFields },
      { new: true, upsert: true, runValidators: true }
    ).lean();

    await logAuditTrail(
      req.user?._id?.toString() || req.user?.name || 'SuperAdmin',
      req.user?.role || 'SuperAdmin',
      'UPSERT_ROLE_CONFIG',
      `RoleConfig:${role}`,
      `Updated role config for ${role}`,
      req
    );

    res.json(doc);
  } catch (err) {
    console.error('upsertRoleConfig error:', err);
    res.status(500).json({ message: 'Failed to save role config' });
  }
};
