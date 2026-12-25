import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Trash2, Settings2, Check, RotateCcw } from 'lucide-react';

const slugifyKey = (label) =>
  String(label || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || `field_${Date.now()}`;

/**
 * Persists a trainer's customizable form schema in localStorage.
 * Once the trainer sets their fields, they reuse them automatically
 * until they choose to add, rename, or remove fields.
 */
export const useDynamicFieldTemplate = (storageKey, defaultFields = []) => {
  const [fields, setFields] = useState(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore parse errors
    }
    return defaultFields;
  });

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(fields));
    } catch {
      // ignore storage errors
    }
  }, [storageKey, fields]);

  const addField = useCallback((label, type = 'text') => {
    const trimmed = String(label || '').trim();
    if (!trimmed) return false;
    setFields(prev => {
      const exists = prev.some(f => f.label.toLowerCase() === trimmed.toLowerCase());
      if (exists) return prev;
      return [...prev, { key: `${slugifyKey(trimmed)}_${Date.now().toString(36)}`, label: trimmed, type }];
    });
    return true;
  }, []);

  const removeField = useCallback((key) => {
    setFields(prev => prev.filter(f => f.key !== key));
  }, []);

  const renameField = useCallback((key, newLabel) => {
    const trimmed = String(newLabel || '').trim();
    if (!trimmed) return;
    setFields(prev => prev.map(f => (f.key === key ? { ...f, label: trimmed } : f)));
  }, []);

  const resetToDefaults = useCallback(() => {
    if (!window.confirm('Reset custom fields back to starter defaults? Any custom fields you added will be removed.')) {
      return;
    }
    setFields(defaultFields);
  }, [defaultFields]);

  return { fields, addField, removeField, renameField, resetToDefaults };
};

/**
 * Converts saved customFields array ([{ label, value }]) into a label->value map
 * and back so forms stay clean and dynamic.
 */
export const customFieldsArrayToMap = (arr) => {
  const map = {};
  if (!Array.isArray(arr)) return map;
  arr.forEach(item => {
    if (item && item.label) {
      map[item.label] = item.value ?? '';
    }
  });
  return map;
};

export const mapToCustomFieldsArray = (templateFields, valuesMap) => {
  const seen = new Set();
  const result = [];

  templateFields.forEach(f => {
    seen.add(f.label);
    const val = valuesMap[f.label];
    result.push({ label: f.label, value: val !== undefined && val !== null ? String(val) : '' });
  });

  // Preserve any extra fields that existed on the item
  Object.keys(valuesMap || {}).forEach(label => {
    if (!seen.has(label) && String(valuesMap[label] ?? '').trim() !== '') {
      result.push({ label, value: String(valuesMap[label]) });
    }
  });

  return result;
};

/**
 * Reusable Dynamic Form Fields UI with inline "Customize Form Fields" editor.
 */
export const DynamicFieldSection = ({
  template,
  valuesMap,
  onChangeValue,
  title = 'Custom Form Fields'
}) => {
  const [customizing, setCustomizing] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newType, setNewType] = useState('text');

  const handleAdd = (e) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    template.addField(newLabel, newType);
    setNewLabel('');
    setNewType('text');
  };

  // Merge template fields + any extra keys already present on valuesMap
  const templateLabels = new Set(template.fields.map(f => f.label));
  const extraLabels = Object.keys(valuesMap || {}).filter(
    lbl => !templateLabels.has(lbl) && String(valuesMap[lbl] ?? '').trim() !== ''
  );

  return (
    <div style={{
      background: 'rgba(15, 23, 42, 0.55)',
      border: '1px solid #334155',
      borderRadius: '12px',
      padding: '16px',
      display: 'flex',
      flexDirection: 'column',
      gap: '14px'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <h4 style={{ margin: 0, fontSize: '0.95rem', color: '#f8fafc', fontWeight: 700 }}>{title}</h4>
          <p style={{ margin: '2px 0 0 0', fontSize: '0.78rem', color: '#94a3b8' }}>
            Your saved fields stay active for future entries. Customize anytime.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCustomizing(v => !v)}
          style={{
            background: customizing ? 'rgba(16, 185, 129, 0.15)' : 'rgba(59, 130, 246, 0.15)',
            color: customizing ? '#34d399' : '#60a5fa',
            border: `1px solid ${customizing ? 'rgba(16, 185, 129, 0.35)' : 'rgba(59, 130, 246, 0.35)'}`,
            borderRadius: '8px',
            padding: '6px 12px',
            fontSize: '0.8rem',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          {customizing ? <><Check size={14} /> Done Customizing</> : <><Settings2 size={14} /> Customize Form Fields</>}
        </button>
      </div>

      {/* Inline Field Schema Customizer */}
      {customizing && (
        <div style={{
          background: '#0f172a',
          border: '1px solid #1e293b',
          borderRadius: '10px',
          padding: '14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px'
        }}>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="text"
              placeholder="New field name (e.g. Serving Size, Equipment, Tip...)"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(e); }}
              style={{
                flex: '1 1 200px',
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '8px',
                padding: '8px 12px',
                color: '#f8fafc',
                fontSize: '0.85rem'
              }}
            />
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value)}
              style={{
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '8px',
                padding: '8px 10px',
                color: '#f8fafc',
                fontSize: '0.85rem'
              }}
            >
              <option value="text">Short Text</option>
              <option value="textarea">Long Text / Notes</option>
              <option value="number">Number</option>
            </select>
            <button
              type="button"
              onClick={handleAdd}
              style={{
                background: '#3b82f6',
                color: '#fff',
                border: 'none',
                borderRadius: '8px',
                padding: '8px 14px',
                fontWeight: 600,
                fontSize: '0.85rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <Plus size={15} /> Add Field
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {template.fields.map((field) => (
              <div
                key={field.key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: '#1e293b',
                  padding: '6px 10px',
                  borderRadius: '8px'
                }}
              >
                <input
                  type="text"
                  value={field.label}
                  onChange={(e) => template.renameField(field.key, e.target.value)}
                  style={{
                    flex: 1,
                    background: 'transparent',
                    border: 'none',
                    color: '#e2e8f0',
                    fontSize: '0.85rem',
                    outline: 'none'
                  }}
                />
                <span style={{ fontSize: '0.72rem', color: '#94a3b8', textTransform: 'uppercase' }}>
                  {field.type}
                </span>
                <button
                  type="button"
                  onClick={() => template.removeField(field.key)}
                  title="Remove field"
                  style={{
                    background: 'rgba(239, 68, 68, 0.15)',
                    color: '#f87171',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '4px 8px',
                    cursor: 'pointer'
                  }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={template.resetToDefaults}
              style={{
                background: 'transparent',
                color: '#94a3b8',
                border: '1px solid #334155',
                borderRadius: '6px',
                padding: '4px 10px',
                fontSize: '0.75rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              <RotateCcw size={12} /> Reset to Starter Fields
            </button>
          </div>
        </div>
      )}

      {/* Actual Form Inputs for the Active Fields */}
      {template.fields.length === 0 && extraLabels.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '16px', color: '#94a3b8', fontSize: '0.85rem' }}>
          No custom fields configured yet. Click "Customize Form Fields" above to add your own fields.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
          {template.fields.map(field => (
            <div
              key={field.key}
              style={{ gridColumn: field.type === 'textarea' ? '1 / -1' : 'auto' }}
            >
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '5px' }}>
                {field.label}
              </label>
              {field.type === 'textarea' ? (
                <textarea
                  rows={2}
                  value={valuesMap[field.label] ?? ''}
                  onChange={(e) => onChangeValue(field.label, e.target.value)}
                  placeholder={`Enter ${field.label.toLowerCase()}...`}
                  style={{
                    width: '100%',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    padding: '8px 12px',
                    color: '#f8fafc',
                    fontSize: '0.88rem',
                    resize: 'vertical'
                  }}
                />
              ) : (
                <input
                  type={field.type === 'number' ? 'number' : 'text'}
                  value={valuesMap[field.label] ?? ''}
                  onChange={(e) => onChangeValue(field.label, e.target.value)}
                  placeholder={`Enter ${field.label.toLowerCase()}...`}
                  style={{
                    width: '100%',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    padding: '8px 12px',
                    color: '#f8fafc',
                    fontSize: '0.88rem'
                  }}
                />
              )}
            </div>
          ))}

          {extraLabels.map(label => (
            <div key={label}>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#94a3b8', marginBottom: '5px' }}>
                {label} (Saved)
              </label>
              <input
                type="text"
                value={valuesMap[label] ?? ''}
                onChange={(e) => onChangeValue(label, e.target.value)}
                style={{
                  width: '100%',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  padding: '8px 12px',
                  color: '#f8fafc',
                  fontSize: '0.88rem'
                }}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
