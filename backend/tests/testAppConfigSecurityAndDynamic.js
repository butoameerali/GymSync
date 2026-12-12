import assert from 'assert';
import mongoose from 'mongoose';
import CardTheme from '../models/CardTheme.js';
import SiteContent from '../models/SiteContent.js';
import RoleConfig from '../models/RoleConfig.js';
import AuditLog from '../models/AuditLog.js';
import {
  getBootstrapConfig,
  upsertCardTheme,
  deleteCardTheme,
  upsertSiteContent,
  upsertRoleConfig,
  seedDefaultAppConfigsIfMissing,
} from '../controllers/appConfigController.js';
import appConfigRoutes from '../routes/appConfigRoutes.js';

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

function installInMemoryModelStubs() {
  const stores = {
    themes: new Map(),
    site: new Map(),
    roles: new Map(),
    audits: [],
  };

  const wrapLean = (value) => ({ lean: async () => value });
  const wrapSortLean = (arr) => ({
    sort: () => ({ lean: async () => arr }),
    lean: async () => arr,
  });

  CardTheme.bulkWrite = async (ops) => {
    for (const op of ops) {
      const id = op.updateOne.filter.id;
      if (!stores.themes.has(id)) {
        stores.themes.set(id, { isActive: true, ...op.updateOne.update.$setOnInsert });
      }
    }
  };
  CardTheme.find = (query = {}) => {
    const items = Array.from(stores.themes.values()).filter((t) => (query.isActive !== undefined ? t.isActive === query.isActive : true));
    return wrapSortLean(items);
  };
  CardTheme.findOneAndUpdate = ({ id }, update) => {
    const existing = stores.themes.get(id) || {};
    const next = { ...existing, ...(update.$set || update), id };
    stores.themes.set(id, next);
    return wrapLean(next);
  };
  CardTheme.findOneAndDelete = async ({ id }) => {
    const existing = stores.themes.get(id) || null;
    if (existing) stores.themes.delete(id);
    return existing;
  };

  SiteContent.bulkWrite = async (ops) => {
    for (const op of ops) {
      const key = op.updateOne.filter.key;
      if (!stores.site.has(key)) {
        stores.site.set(key, { ...op.updateOne.update.$setOnInsert });
      }
    }
  };
  SiteContent.find = (query = {}) => {
    const keys = query.key?.$in || [];
    const items = keys.length ? keys.map((k) => stores.site.get(k)).filter(Boolean) : Array.from(stores.site.values());
    return wrapLean(items);
  };
  SiteContent.findOne = ({ key }) => wrapLean(stores.site.get(key) || null);
  SiteContent.findOneAndUpdate = ({ key }, update) => {
    const existing = stores.site.get(key) || {};
    const next = { ...existing, ...(update.$set || update), key };
    stores.site.set(key, next);
    return wrapLean(next);
  };

  RoleConfig.bulkWrite = async (ops) => {
    for (const op of ops) {
      const role = op.updateOne.filter.role;
      if (!stores.roles.has(role)) {
        stores.roles.set(role, { isActive: true, ...op.updateOne.update.$setOnInsert });
      }
    }
  };
  RoleConfig.find = (query = {}) => {
    const items = Array.from(stores.roles.values()).filter((r) => (query.isActive !== undefined ? r.isActive === query.isActive : true));
    return wrapLean(items);
  };
  RoleConfig.findOneAndUpdate = ({ role }, update) => {
    const existing = stores.roles.get(role) || {};
    const next = { ...existing, ...(update.$set || update), role };
    stores.roles.set(role, next);
    return wrapLean(next);
  };

  AuditLog.create = async (entry) => {
    stores.audits.push(entry);
    return entry;
  };
  AuditLog.countDocuments = async (query = {}) => {
    const allowed = query.action?.$in || [];
    return stores.audits.filter((a) => (allowed.length ? allowed.includes(a.action) : true)).length;
  };
}

async function runTests() {
  const useRealTestDb = Boolean(process.env.MONGO_URI_TEST && process.env.MONGO_URI_TEST !== process.env.MONGO_URI);
  if (useRealTestDb) {
    await mongoose.connect(process.env.MONGO_URI_TEST);
    await Promise.all([
      CardTheme.deleteMany({}),
      SiteContent.deleteMany({}),
      RoleConfig.deleteMany({}),
      AuditLog.deleteMany({ action: { $in: ['UPSERT_CARD_THEME', 'DELETE_CARD_THEME', 'UPSERT_SITE_CONTENT', 'UPSERT_ROLE_CONFIG'] } }),
    ]);
  } else {
    installInMemoryModelStubs();
  }

  try {
    // 1. Force seed & verify bootstrap returns dynamic fitness + social configs
    await seedDefaultAppConfigsIfMissing(true);
    const bootRes = createMockRes();
    await getBootstrapConfig({}, bootRes);
    assert.strictEqual(bootRes.statusCode, 200);
    assert.ok(Array.isArray(bootRes.body.cardThemes) && bootRes.body.cardThemes.length >= 1, 'cardThemes should be seeded');
    assert.strictEqual(bootRes.body.featureFlags.freeChoiceExercisesEnabled, true, 'featureFlags should include freeChoiceExercisesEnabled');
    assert.strictEqual(bootRes.body.fitnessRules.allowFreeChoiceDailyWorkout, true, 'fitnessRules should include allowFreeChoiceDailyWorkout');
    assert.ok(Array.isArray(bootRes.body.socialConfig.postCategories), 'socialConfig should include postCategories');

    // 2. Verify true DB-first behavior: deleting a key from master_options persists (not resurrected by hardcoded defaults)
    const updatedMaster = { ...bootRes.body.masterOptions };
    delete updatedMaster.cities;
    const siteRes = createMockRes();
    await upsertSiteContent(
      {
        params: { key: 'master_options' },
        body: { title: 'Platform Master Options', metadata: updatedMaster },
        user: { _id: 'admin-1', name: 'Test Admin', role: 'Admin' },
        ip: '127.0.0.1',
      },
      siteRes
    );
    assert.strictEqual(siteRes.statusCode, 200);

    const bootRes2 = createMockRes();
    await getBootstrapConfig({}, bootRes2);
    assert.strictEqual(bootRes2.statusCode, 200);
    assert.strictEqual(bootRes2.body.masterOptions.cities, undefined, 'Deleted masterOptions key must NOT be resurrected from hardcoded defaults');

    // 3. Verify mass-assignment protection & ID validation in upsertCardTheme
    const badThemeRes = createMockRes();
    await upsertCardTheme(
      { params: { id: '../bad!' }, body: { name: 'Bad' }, user: { _id: 'admin-1', role: 'Admin' } },
      badThemeRes
    );
    assert.strictEqual(badThemeRes.statusCode, 400, 'Invalid theme id must be rejected');

    const safeThemeRes = createMockRes();
    await upsertCardTheme(
      {
        params: { id: 'neon_test' },
        body: {
          name: 'Neon Test',
          swatch: '#00ff00',
          text: '#ffffff',
          subText: '#cccccc',
          surfaceBg: '#111111',
          surfaceSecondary: '#000000',
          borderColor: '#00ff00',
          pillBg: '#00ff00',
          pillText: '#000000',
          tileBg: '#111111',
          tileBorder: '#00ff00',
          btnBg: '#00ff00',
          btnText: '#000000',
          photoBg: '#000000',
          injectedEvilField: 'should_be_stripped',
        },
        user: { _id: 'admin-1', name: 'Test Admin', role: 'Admin' },
        ip: '127.0.0.1',
      },
      safeThemeRes
    );
    assert.strictEqual(safeThemeRes.statusCode, 200);
    assert.strictEqual(safeThemeRes.body.injectedEvilField, undefined, 'Disallowed fields must be stripped');

    // 4. Verify deleteCardTheme + audit log
    const delThemeRes = createMockRes();
    await deleteCardTheme(
      { params: { id: 'neon_test' }, user: { _id: 'admin-1', name: 'Test Admin', role: 'Admin' }, ip: '127.0.0.1' },
      delThemeRes
    );
    assert.strictEqual(delThemeRes.statusCode, 200);

    // 5. Verify upsertRoleConfig rejects invalid roles & logs audit trail
    const badRoleRes = createMockRes();
    await upsertRoleConfig(
      { params: { role: 'HackerRole' }, body: { navigation: [] }, user: { _id: 'sa-1', role: 'SuperAdmin' } },
      badRoleRes
    );
    assert.strictEqual(badRoleRes.statusCode, 400, 'Unknown role must be rejected');

    const goodRoleRes = createMockRes();
    await upsertRoleConfig(
      {
        params: { role: 'User' },
        body: { navigation: [{ id: 'overview', label: 'Daily Hub', icon: 'Activity' }] },
        user: { _id: 'sa-1', name: 'Super Admin', role: 'SuperAdmin' },
        ip: '127.0.0.1',
      },
      goodRoleRes
    );
    assert.strictEqual(goodRoleRes.statusCode, 200);
    assert.strictEqual(goodRoleRes.body.navigation[0].label, 'Daily Hub');

    const auditCount = await AuditLog.countDocuments({
      action: { $in: ['UPSERT_CARD_THEME', 'DELETE_CARD_THEME', 'UPSERT_SITE_CONTENT', 'UPSERT_ROLE_CONFIG'] },
    });
    assert.strictEqual(auditCount, 4, 'All 4 config mutations must create AuditLog entries');

    // 6. Verify route-level SuperAdmin restriction on PUT /role-configs/:role
    const roleLayer = appConfigRoutes.stack.find(
      (layer) => layer.route && layer.route.path === '/role-configs/:role' && layer.route.methods.put
    );
    assert.ok(roleLayer, 'PUT /role-configs/:role route must exist');
    const authGuard = roleLayer.route.stack[1].handle;
    const forbiddenRes = createMockRes();
    let nextCalled = false;
    authGuard({ user: { role: 'Admin' } }, forbiddenRes, () => { nextCalled = true; });
    assert.strictEqual(nextCalled, false, 'Regular Admin must NOT pass SuperAdmin guard on role-configs');
    assert.strictEqual(forbiddenRes.statusCode, 403, 'Regular Admin must receive 403 Forbidden on role-configs');

    console.log(`✅ All AppConfig DB-first & security tests passed (6/6) [${useRealTestDb ? 'MongoDB Test DB' : 'In-Memory Stub'}]`);
  } finally {
    if (useRealTestDb) {
      await mongoose.disconnect();
    }
  }
}

runTests().catch((err) => {
  console.error('❌ AppConfig test failed:', err);
  process.exit(1);
});
