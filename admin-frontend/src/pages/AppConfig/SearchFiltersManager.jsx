import React, { useEffect, useState } from 'react';
import { Plus, Save, Sparkles, Trash2, X } from 'lucide-react';
import { toast } from 'react-toastify';

const ALL_CATEGORIES = ['all', 'users', 'gyms', 'posts', 'programs'];

const SearchFiltersManager = ({
  initialConfig,
  request,
  onSaved,
  onDirtyChange,
}) => {
  const [config, setConfig] = useState(
    initialConfig || { aiEnabled: true, categories: [], groups: [] }
  );
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [newOptText, setNewOptText] = useState({});
  const [newGroupLabel, setNewGroupLabel] = useState('');
  const [newGroupType, setNewGroupType] = useState('pills');
  const [newCatLabel, setNewCatLabel] = useState('');

  useEffect(() => {
    if (initialConfig) {
      setConfig(initialConfig);
    }
  }, [initialConfig]);

  useEffect(() => {
    if (onDirtyChange) {
      const base = initialConfig || { aiEnabled: true, categories: [], groups: [] };
      onDirtyChange(JSON.stringify(config) !== JSON.stringify(base));
    }
  }, [config, initialConfig, onDirtyChange]);

  const updateGroup = (idx, patch) => {
    setConfig((prev) => ({
      ...prev,
      groups: (prev.groups || []).map((g, i) => (i === idx ? { ...g, ...patch } : g)),
    }));
  };

  const toggleGroupCategory = (idx, catId) => {
    const grp = config.groups[idx];
    const current = Array.isArray(grp.appliesTo) ? grp.appliesTo : [];
    const next = current.includes(catId)
      ? current.filter((c) => c !== catId)
      : [...current, catId];
    updateGroup(idx, { appliesTo: next });
  };

  const addOptionToGroup = (idx) => {
    const raw = String(newOptText[idx] || '').trim();
    if (!raw) return;
    const grp = config.groups[idx];
    const current = Array.isArray(grp.options) ? grp.options : [];
    const entry = grp.type === 'pills' || grp.type === 'text_pills'
      ? (current.some((o) => typeof o === 'object') ? { label: raw, value: raw } : raw)
      : { label: raw, value: raw };
    updateGroup(idx, { options: [...current, entry] });
    setNewOptText((prev) => ({ ...prev, [idx]: '' }));
  };

  const removeOptionFromGroup = (idx, optIdx) => {
    const grp = config.groups[idx];
    updateGroup(idx, {
      options: (grp.options || []).filter((_, i) => i !== optIdx),
    });
  };

  const addNewGroup = () => {
    const label = newGroupLabel.trim();
    if (!label) return;
    const id = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `filter_${Date.now()}`;
    const nextGroup = {
      id,
      label,
      type: newGroupType,
      appliesTo: ['all'],
      enabled: true,
      order: (config.groups?.length || 0) + 1,
      options: [],
    };
    setConfig((prev) => ({ ...prev, groups: [...(prev.groups || []), nextGroup] }));
    setNewGroupLabel('');
  };

  const addNewCategory = () => {
    const label = newCatLabel.trim();
    if (!label) return;
    const id = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `cat_${Date.now()}`;
    const existing = config.categories || [];
    if (existing.some((c) => c.id === id)) {
      toast.warning(`Category "${label}" already exists.`);
      return;
    }
    setConfig((prev) => ({
      ...prev,
      categories: [...(prev.categories || []), { id, label, enabled: true }],
    }));
    setNewCatLabel('');
  };

  const deleteGroup = (idx) => {
    const grp = config.groups?.[idx];
    if (!window.confirm(`Delete filter group "${grp?.label || 'this group'}"?`)) return;
    setConfig((prev) => ({
      ...prev,
      groups: (prev.groups || []).filter((_, i) => i !== idx),
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await request('/api/app-config/site-content/search_filters', {
        method: 'PUT',
        body: JSON.stringify({
          key: 'search_filters',
          title: 'Dynamic Search Filters',
          intro: 'Admin-managed & AI-syncable search categories and filter groups.',
          metadata: config,
        }),
      });
      toast.success('Dynamic search filters saved');
      if (onSaved) await onSaved();
    } catch (err) {
      toast.error(err.message || 'Failed to save search filters');
    } finally {
      setSaving(false);
    }
  };

  const handleAiSync = async () => {
    setSyncing(true);
    try {
      const data = await request('/api/search/ai-sync-filters', { method: 'POST' });
      if (data?.config) setConfig(data.config);
      toast.success(
        `AI Sync complete: ${data?.stats?.areasDiscovered || 0} areas & ${data?.stats?.tagsDiscovered || 0} tags updated`
      );
      if (onSaved) await onSaved();
    } catch (err) {
      toast.error(err.message || 'AI sync failed');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <section style={{ background: '#111827', border: '1px solid #1f2937', borderRadius: 12, padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0 }}>Dynamic Search Filters</h2>
          <p style={{ color: '#9ca3af', margin: '4px 0 0', fontSize: 13 }}>
            Control what categories and filter groups appear inside the Search Filter panel, or auto-sync options from live database records.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#e5e7eb', cursor: 'pointer', padding: '7px 12px', borderRadius: 8, border: '1px solid #374151', background: '#0b1220' }}>
            <input
              type="checkbox"
              checked={config.aiEnabled !== false}
              onChange={(e) => setConfig((prev) => ({ ...prev, aiEnabled: e.target.checked }))}
            />
            AI Smart Filter
          </label>
          <button
            type="button"
            disabled={syncing}
            onClick={handleAiSync}
            style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid #2563eb', background: 'rgba(37, 99, 235, 0.16)', color: '#93c5fd', fontWeight: 700, fontSize: 13, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <Sparkles size={15} />
            {syncing ? 'Syncing from DB…' : 'AI Auto-Sync from Database'}
          </button>
        </div>
      </div>

      {/* Categories inside filter */}
      <div style={{ background: '#0b1220', border: '1px solid #1f2937', borderRadius: 10, padding: 14, marginBottom: 16 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#9ca3af', textTransform: 'uppercase', marginBottom: 10 }}>
          Filter Categories (Inside Filter Panel)
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {(config.categories || []).map((cat, idx) => (
            <div key={cat.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 10px', borderRadius: 8, background: '#111827', border: '1px solid #374151' }}>
              <input
                type="checkbox"
                checked={cat.enabled !== false}
                onChange={(e) => {
                  const nextCats = (config.categories || []).map((c, i) =>
                    i === idx ? { ...c, enabled: e.target.checked } : c
                  );
                  setConfig((prev) => ({ ...prev, categories: nextCats }));
                }}
              />
              <input
                value={cat.label}
                onChange={(e) => {
                  const nextCats = (config.categories || []).map((c, i) =>
                    i === idx ? { ...c, label: e.target.value } : c
                  );
                  setConfig((prev) => ({ ...prev, categories: nextCats }));
                }}
                style={{ background: 'transparent', border: 0, color: '#f3f4f6', fontSize: 13, fontWeight: 600, width: 120, outline: 'none' }}
              />
            </div>
          ))}
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <input
              value={newCatLabel}
              onChange={(e) => setNewCatLabel(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addNewCategory(); } }}
              placeholder="New category..."
              style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #374151', background: '#111827', color: '#f3f4f6', fontSize: 12, width: 140 }}
            />
            <button
              type="button"
              onClick={addNewCategory}
              style={{ padding: '6px 10px', borderRadius: 8, border: 0, background: '#10b981', color: '#022c22', fontWeight: 700, cursor: 'pointer', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}
            >
              <Plus size={14} /> Add
            </button>
          </div>
        </div>
      </div>

      {/* Dynamic Filter Groups */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 14 }}>
        {(config.groups || []).map((grp, idx) => (
          <div key={grp.id} style={{ background: '#0b1220', border: '1px solid #1f2937', borderRadius: 10, padding: 14, opacity: grp.enabled === false ? 0.6 : 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
                <input
                  type="checkbox"
                  checked={grp.enabled !== false}
                  onChange={(e) => updateGroup(idx, { enabled: e.target.checked })}
                />
                <input
                  value={grp.label}
                  onChange={(e) => updateGroup(idx, { label: e.target.value })}
                  style={{ background: 'transparent', border: '1px solid #374151', borderRadius: 6, padding: '4px 8px', color: '#60a5fa', fontWeight: 700, fontSize: 13, flex: 1 }}
                />
              </div>
              <button
                type="button"
                onClick={() => deleteGroup(idx)}
                title="Delete group"
                style={{ background: 'none', border: 0, color: '#f87171', cursor: 'pointer', padding: 4 }}
              >
                <Trash2 size={14} />
              </button>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
              <span style={{ fontSize: 11, color: '#9ca3af', alignSelf: 'center', marginRight: 4 }}>Show in:</span>
              {ALL_CATEGORIES.map((catId) => {
                const active = Array.isArray(grp.appliesTo) && grp.appliesTo.includes(catId);
                return (
                  <button
                    key={catId}
                    type="button"
                    onClick={() => toggleGroupCategory(idx, catId)}
                    style={{
                      padding: '3px 8px',
                      borderRadius: 999,
                      border: `1px solid ${active ? '#2563eb' : '#374151'}`,
                      background: active ? '#1d4ed8' : '#111827',
                      color: active ? '#fff' : '#9ca3af',
                      fontSize: 11,
                      cursor: 'pointer',
                    }}
                  >
                    {catId}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
              {(grp.options || []).map((opt, optIdx) => {
                const label = typeof opt === 'string' ? opt : (opt.label || opt.value || JSON.stringify(opt));
                return (
                  <span key={`${grp.id}-opt-${optIdx}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 9px', borderRadius: 999, background: '#1f2937', color: '#e5e7eb', fontSize: 12 }}>
                    {label}
                    <button
                      type="button"
                      onClick={() => removeOptionFromGroup(idx, optIdx)}
                      style={{ background: 'none', border: 0, color: '#9ca3af', cursor: 'pointer', padding: 0, display: 'inline-flex' }}
                    >
                      <X size={11} />
                    </button>
                  </span>
                );
              })}
            </div>

            {(grp.type === 'pills' || grp.type === 'text_pills') && (
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  value={newOptText[idx] || ''}
                  onChange={(e) => setNewOptText((prev) => ({ ...prev, [idx]: e.target.value }))}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addOptionToGroup(idx); } }}
                  placeholder="Add option..."
                  style={{ flex: 1, padding: '6px 10px', borderRadius: 6, border: '1px solid #374151', background: '#111827', color: '#f3f4f6', fontSize: 12 }}
                />
                <button
                  type="button"
                  onClick={() => addOptionToGroup(idx)}
                  style={{ padding: '6px 10px', borderRadius: 6, border: 0, background: '#2563eb', color: '#fff', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                >
                  <Plus size={14} />
                </button>
              </div>
            )}
          </div>
        ))}

        {/* Add New Filter Group */}
        <div style={{ background: '#0b1220', border: '1px dashed #374151', borderRadius: 10, padding: 14, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 }}>
          <div style={{ fontWeight: 700, fontSize: 13, color: '#9ca3af' }}>Add Custom Filter Group</div>
          <input
            value={newGroupLabel}
            onChange={(e) => setNewGroupLabel(e.target.value)}
            placeholder="Label (e.g. Workout Timing)"
            style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #374151', background: '#111827', color: '#f3f4f6', fontSize: 12 }}
          />
          <div style={{ display: 'flex', gap: 6 }}>
            <select
              value={newGroupType}
              onChange={(e) => setNewGroupType(e.target.value)}
              style={{ flex: 1, padding: '7px 10px', borderRadius: 6, border: '1px solid #374151', background: '#111827', color: '#f3f4f6', fontSize: 12 }}
            >
              <option value="pills">Pills</option>
              <option value="text_pills">Text + Pills</option>
            </select>
            <button
              type="button"
              onClick={addNewGroup}
              style={{ padding: '7px 12px', borderRadius: 6, border: 0, background: '#10b981', color: '#022c22', fontWeight: 700, cursor: 'pointer', fontSize: 12 }}
            >
              Create
            </button>
          </div>
        </div>
      </div>

      <button
        disabled={saving}
        onClick={handleSave}
        style={{ marginTop: 16, padding: '10px 18px', borderRadius: 8, border: 0, color: 'white', background: '#2563eb', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700 }}
      >
        <Save size={16} />
        {saving ? 'Saving…' : 'Save Search Filters'}
      </button>
    </section>
  );
};

export default SearchFiltersManager;
