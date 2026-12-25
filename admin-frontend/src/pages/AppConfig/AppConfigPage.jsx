import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, RefreshCw, Save, Settings2, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { useAdminAuth } from '../../context/AdminAuthContext';
import SearchFiltersManager from './SearchFiltersManager';

const CONTENT_KEYS = ['feature_flags', 'fitness_rules', 'social_config', 'legal_privacy', 'legal_terms', 'legal_regulations', 'legal_disclaimer', 'certificate_template', 'form_schemas', 'system_contacts'];
const panelStyle = { background: '#111827', border: '1px solid #1f2937', borderRadius: 12, padding: 20, marginBottom: 16 };
const inputStyle = { width: '100%', minHeight: 380, boxSizing: 'border-box', background: '#0b1220', color: '#e5e7eb', border: '1px solid #374151', borderRadius: 8, padding: 14, fontFamily: 'monospace', fontSize: 13 };

const AppConfigPage = () => {
  const { authHeaders, role: staffRole } = useAdminAuth();
  const isSuperAdmin = String(staffRole || '').toLowerCase().replace(/_/g, '') === 'superadmin';
  const [tab, setTab] = useState('master');
  const [masterObj, setMasterObj] = useState({});
  const [searchFiltersConfig, setSearchFiltersConfig] = useState(null);
  const [master, setMaster] = useState('{}');
  const [rawMasterMode, setRawMasterMode] = useState(false);
  const [draftInputs, setDraftInputs] = useState({});
  const [newCategoryKey, setNewCategoryKey] = useState('');
  const [legalKey, setLegalKey] = useState(CONTENT_KEYS[0]);
  const [legal, setLegal] = useState('{}');
  const [roles, setRoles] = useState([]);
  const [role, setRole] = useState('');
  const [roleJson, setRoleJson] = useState('{}');
  const [themes, setThemes] = useState('[]');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSnapshots, setSavedSnapshots] = useState({ master: '{}', legal: '{}', themes: '[]' });
  const [filtersDirty, setFiltersDirty] = useState(false);
  const roleRef = useRef(role);
  roleRef.current = role;

  const request = useCallback(async (url, options = {}) => {
    const res = await fetch(url, { ...options, headers: { ...authHeaders(), ...options.headers } });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || `Request failed (${res.status})`);
    return data;
  }, [authHeaders]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [bootstrap, roleData, content, themeData] = await Promise.all([
        request('/api/app-config/bootstrap'),
        request('/api/app-config/role-configs'),
        request(`/api/app-config/site-content/${legalKey}`).catch(() => null),
        request('/api/app-config/card-themes'),
      ]);
      const masterStr = JSON.stringify(bootstrap.masterOptions || {}, null, 2);
      const legalStr = JSON.stringify(content || { key: legalKey, title: '', intro: '', sections: [], metadata: {} }, null, 2);
      const themesStr = JSON.stringify(themeData || [], null, 2);
      setMasterObj(bootstrap.masterOptions || {});
      setSearchFiltersConfig(bootstrap.searchFilters || null);
      setMaster(masterStr);
      setRoles(Array.isArray(roleData) ? roleData : []);
      const selected = (Array.isArray(roleData) ? roleData : []).find((item) => item.role === roleRef.current) || roleData?.[0];
      if (selected) {
        setRole(selected.role);
        setRoleJson(JSON.stringify(selected, null, 2));
      }
      setLegal(legalStr);
      setThemes(themesStr);
      setSavedSnapshots({ master: masterStr, legal: legalStr, themes: themesStr });
      setFiltersDirty(false);
    } catch (error) {
      toast.error(error.message || 'Could not load app configuration');
    } finally {
      setLoading(false);
    }
  }, [legalKey, request]);

  useEffect(() => { load(); }, [load]);

  const saveJson = async (text, label, saveFn) => {
    let value;
    try { value = JSON.parse(text); } catch { toast.error('Fix the JSON syntax before saving.'); return; }
    setSaving(true);
    try { await saveFn(value); toast.success(`${label} saved`); await load(); }
    catch (error) { toast.error(error.message || `Could not save ${label.toLowerCase()}`); }
    finally { setSaving(false); }
  };

  const saveMaster = () => {
    if (rawMasterMode) {
      return saveJson(master, 'Master options', (metadata) => request('/api/app-config/site-content/master_options', {
        method: 'PUT', body: JSON.stringify({ key: 'master_options', title: 'Platform Master Options', metadata }),
      }));
    }
    return saveJson(JSON.stringify(masterObj), 'Master options', (metadata) => request('/api/app-config/site-content/master_options', {
      method: 'PUT', body: JSON.stringify({ key: 'master_options', title: 'Platform Master Options', metadata }),
    }));
  };

  const addMasterItem = (key) => {
    const val = String(draftInputs[key] || '').trim();
    if (!val) return;
    setMasterObj((prev) => {
      const current = Array.isArray(prev[key]) ? prev[key] : [];
      if (current.includes(val)) return prev;
      const next = { ...prev, [key]: [...current, val] };
      setMaster(JSON.stringify(next, null, 2));
      return next;
    });
    setDraftInputs((prev) => ({ ...prev, [key]: '' }));
  };

  const removeMasterItem = (key, idx) => {
    setMasterObj((prev) => {
      const current = Array.isArray(prev[key]) ? prev[key] : [];
      const next = { ...prev, [key]: current.filter((_, i) => i !== idx) };
      setMaster(JSON.stringify(next, null, 2));
      return next;
    });
  };

  const addMasterCategory = () => {
    const clean = newCategoryKey.trim().replace(/[^a-zA-Z0-9_]/g, '');
    if (!clean || masterObj[clean]) return;
    const next = { ...masterObj, [clean]: [] };
    setMasterObj(next);
    setMaster(JSON.stringify(next, null, 2));
    setNewCategoryKey('');
  };
  const saveLegal = () => saveJson(legal, 'Content', (doc) => request(`/api/app-config/site-content/${legalKey}`, {
    method: 'PUT', body: JSON.stringify({ ...doc, key: legalKey }),
  }));
  const saveRole = () => saveJson(roleJson, 'Role configuration', (doc) => request(`/api/app-config/role-configs/${encodeURIComponent(doc.role)}`, {
    method: 'PUT', body: JSON.stringify(doc),
  }));
  const saveThemes = () => saveJson(themes, 'Card themes', async (items) => {
    if (!Array.isArray(items)) throw new Error('Card themes must be a JSON array.');
    await Promise.all(items.map((theme) => request(`/api/app-config/card-themes/${encodeURIComponent(theme.id)}`, {
      method: 'PUT', body: JSON.stringify(theme),
    })));
  });

  const tabs = [
    ['master', 'Master options'],
    ['filters', 'Search Filters'],
    ['legal', 'Content & form schemas'],
    ...(isSuperAdmin ? [['roles', 'Role menus & permissions']] : []),
    ['themes', 'Card themes']
  ];
  const selectedRole = roles.find((item) => item.role === role);
  const dirtyTabs = {
    master: master !== savedSnapshots.master,
    filters: filtersDirty,
    legal: legal !== savedSnapshots.legal,
    roles: Boolean(selectedRole) && roleJson !== JSON.stringify(selectedRole, null, 2),
    themes: themes !== savedSnapshots.themes,
  };

  const handleTabSwitch = (nextTab) => {
    if (nextTab === tab) return;
    if (dirtyTabs[tab]) {
      const currentLabel = tabs.find(([id]) => id === tab)?.[1] || tab;
      toast.warning(`You have unsaved changes in "${currentLabel}". Save before refreshing or leaving.`);
    }
    setTab(nextTab);
  };

  return <div style={{ padding: 24, maxWidth: 1200, margin: '0 auto', color: '#f3f4f6' }}>
    <header style={{ marginBottom: 22 }}>
      <h1 style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '1.6rem', margin: 0 }}><Settings2 color="#60a5fa" /> App configuration</h1>
      <p style={{ color: '#9ca3af' }}>Edit database-backed options and content. Keep the JSON valid; changes apply to clients after their config refresh.</p>
    </header>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
      {tabs.map(([id, label]) => (
        <button
          key={id}
          onClick={() => handleTabSwitch(id)}
          style={{
            padding: '9px 14px',
            borderRadius: 8,
            border: `1px solid ${dirtyTabs[id] ? '#f59e0b' : '#374151'}`,
            color: '#f3f4f6',
            background: tab === id ? '#1d4ed8' : '#111827',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span>{label}</span>
          {dirtyTabs[id] && (
            <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 999, background: 'rgba(245, 158, 11, 0.2)', color: '#fbbf24' }}>
              Unsaved
            </span>
          )}
        </button>
      ))}
      <button onClick={load} style={{ marginLeft: 'auto', padding: '9px 14px', borderRadius: 8, border: '1px solid #374151', color: '#d1d5db', background: '#111827', cursor: 'pointer', display: 'flex', gap: 8, alignItems: 'center' }}><RefreshCw size={15} /> Refresh</button>
    </div>
    {loading ? <div style={panelStyle}>Loading configuration…</div> : <>
      {tab === 'master' && (
        <section style={panelStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h2 style={{ margin: 0 }}>Master options</h2>
              <p style={{ color: '#9ca3af', margin: '4px 0 0' }}>Manage dropdowns and presets across Web, Admin & Mobile. Use Raw JSON for option groups with structured objects.</p>
            </div>
            <button
              type="button"
              onClick={() => setRawMasterMode((v) => !v)}
              style={{ padding: '7px 12px', borderRadius: 8, border: '1px solid #374151', background: '#0b1220', color: '#93c5fd', cursor: 'pointer', fontSize: 12, fontWeight: 700 }}
            >
              {rawMasterMode ? 'Visual Editor' : 'Raw JSON'}
            </button>
          </div>

          {rawMasterMode ? (
            <textarea aria-label="Master options JSON" style={inputStyle} value={master} onChange={(e) => setMaster(e.target.value)} />
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 14 }}>
              {Object.entries(masterObj).map(([key, items]) => {
                if (!Array.isArray(items)) return null;
                if (items.some((item) => item && typeof item === 'object')) {
                  return (
                    <div key={key} style={{ background: '#0b1220', border: '1px solid #1f2937', borderRadius: 10, padding: 14, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                          <span style={{ fontWeight: 700, fontSize: 13, color: '#60a5fa' }}>{key}</span>
                          <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 999, background: 'rgba(245, 158, 11, 0.16)', color: '#fbbf24', border: '1px solid rgba(245, 158, 11, 0.3)' }}>
                            Object Array · Raw JSON
                          </span>
                        </div>
                        <p style={{ margin: 0, fontSize: 12, color: '#9ca3af', lineHeight: 1.45 }}>
                          Contains {items.length} structured object{items.length === 1 ? '' : 's'}. Switch to <strong>Raw JSON</strong> mode to edit this group safely.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRawMasterMode(true)}
                        style={{ alignSelf: 'flex-start', padding: '5px 10px', borderRadius: 6, border: '1px solid #374151', background: '#111827', color: '#93c5fd', fontSize: 11, fontWeight: 600, cursor: 'pointer' }}
                      >
                        Edit in Raw JSON
                      </button>
                    </div>
                  );
                }
                return (
                  <div key={key} style={{ background: '#0b1220', border: '1px solid #1f2937', borderRadius: 10, padding: 14 }}>
                    <div style={{ fontWeight: 700, fontSize: 13, color: '#60a5fa', marginBottom: 10 }}>{key}</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                      {items.map((item, idx) => {
                        const label = typeof item === 'object' ? (item.label || item.name || item.id || JSON.stringify(item)) : String(item);
                        return (
                          <span key={`${key}-${idx}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 999, background: '#1f2937', color: '#e5e7eb', fontSize: 12 }}>
                            {label}
                            <button type="button" onClick={() => removeMasterItem(key, idx)} style={{ background: 'none', border: 0, color: '#9ca3af', cursor: 'pointer', padding: 0, display: 'inline-flex' }}>
                              <X size={12} />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        value={draftInputs[key] || ''}
                        onChange={(e) => setDraftInputs((prev) => ({ ...prev, [key]: e.target.value }))}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addMasterItem(key); } }}
                        placeholder={`Add to ${key}...`}
                        style={{ flex: 1, padding: '7px 10px', borderRadius: 6, border: '1px solid #374151', background: '#111827', color: '#f3f4f6', fontSize: 12 }}
                      />
                      <button type="button" onClick={() => addMasterItem(key)} style={{ padding: '7px 10px', borderRadius: 6, border: 0, background: '#2563eb', color: '#fff', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}>
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}

              <div style={{ background: '#0b1220', border: '1px dashed #374151', borderRadius: 10, padding: 14, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 }}>
                <div style={{ fontWeight: 700, fontSize: 13, color: '#9ca3af' }}>Add New Option Group</div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    value={newCategoryKey}
                    onChange={(e) => setNewCategoryKey(e.target.value)}
                    placeholder="e.g. gymEquipmentCategories"
                    style={{ flex: 1, padding: '7px 10px', borderRadius: 6, border: '1px solid #374151', background: '#111827', color: '#f3f4f6', fontSize: 12 }}
                  />
                  <button type="button" onClick={addMasterCategory} style={{ padding: '7px 12px', borderRadius: 6, border: 0, background: '#10b981', color: '#022c22', fontWeight: 700, cursor: 'pointer', fontSize: 12 }}>
                    Create
                  </button>
                </div>
              </div>
            </div>
          )}

          <button disabled={saving} onClick={saveMaster} style={saveButton}>{saving ? 'Saving…' : <><Save size={16} /> Save options</>}</button>
        </section>
      )}
      {tab === 'filters' && (
        <SearchFiltersManager
          initialConfig={searchFiltersConfig}
          request={request}
          onSaved={load}
          onDirtyChange={setFiltersDirty}
        />
      )}
      {tab === 'legal' && <section style={panelStyle}><h2>Legal, assistant and form content</h2><select value={legalKey} onChange={(e) => setLegalKey(e.target.value)} style={selectStyle}>{CONTENT_KEYS.map((key) => <option key={key} value={key}>{key}</option>)}</select><textarea aria-label="Selected content JSON" style={{ ...inputStyle, marginTop: 12 }} value={legal} onChange={(e) => setLegal(e.target.value)} /><button disabled={saving} onClick={saveLegal} style={saveButton}>{saving ? 'Saving…' : <><Save size={16} /> Save content</>}</button></section>}
      {tab === 'roles' && <section style={panelStyle}><h2>Role menus and permissions</h2><select value={role} onChange={(e) => { const value = e.target.value; setRole(value); const selected = roles.find((item) => item.role === value); if (selected) setRoleJson(JSON.stringify(selected, null, 2)); }} style={selectStyle}>{roles.map((item) => <option key={item.role} value={item.role}>{item.role}</option>)}</select><p style={{ color: '#fbbf24' }}>These settings control client-side menus and feature visibility. Backend authorization remains authoritative. Keep menu item IDs aligned with the existing dashboard tabs.</p><textarea aria-label="Role configuration JSON" style={inputStyle} value={roleJson} onChange={(e) => setRoleJson(e.target.value)} /><button disabled={saving || !selectedRole} onClick={saveRole} style={saveButton}>{saving ? 'Saving…' : <><Save size={16} /> Save role config</>}</button></section>}
      {tab === 'themes' && <section style={panelStyle}><h2>Profile card themes</h2><p style={{ color: '#9ca3af' }}>Edit the active theme records as a JSON array. Existing ids are updated; removing an item here does not delete it.</p><textarea aria-label="Card themes JSON" style={inputStyle} value={themes} onChange={(e) => setThemes(e.target.value)} /><button disabled={saving} onClick={saveThemes} style={saveButton}>{saving ? 'Saving…' : <><Save size={16} /> Save themes</>}</button></section>}
    </>}
  </div>;
};

const saveButton = { marginTop: 14, padding: '10px 16px', borderRadius: 8, border: 0, color: 'white', background: '#2563eb', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700 };
const selectStyle = { minWidth: 240, padding: 10, borderRadius: 8, background: '#0b1220', color: '#e5e7eb', border: '1px solid #374151' };

export default AppConfigPage;
