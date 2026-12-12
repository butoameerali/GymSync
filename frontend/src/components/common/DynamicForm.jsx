import React, { useEffect, useState } from 'react';
import { fetchAppBootstrap } from '../../services/appConfigService';

/**
 * Reusable schema-driven form component.
 * Automatically resolves `optionKey` fields from DB `master_options` (/api/app-config/bootstrap).
 */
export default function DynamicForm({
  formKey,
  fields = [],
  initialValues = {},
  onSubmit,
  submitLabel = 'Save',
  submitting = false,
  onCancel,
}) {
  const [resolvedFields, setResolvedFields] = useState(fields);
  const [values, setValues] = useState(() => {
    const init = {};
    for (const f of fields) {
      init[f.name] = initialValues[f.name] ?? f.defaultValue ?? (f.type === 'chips' ? [] : '');
    }
    return init;
  });
  const [masterOptions, setMasterOptions] = useState({});
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchAppBootstrap()
      .then((boot) => {
        if (!active) return;
        if (boot?.masterOptions) setMasterOptions(boot.masterOptions);
        const dbSchema = formKey && Array.isArray(boot?.formSchemas?.[formKey]) ? boot.formSchemas[formKey] : null;
        if (dbSchema && dbSchema.length > 0) {
          setResolvedFields(dbSchema);
          setValues((prev) => {
            const next = { ...prev };
            for (const f of dbSchema) {
              if (next[f.name] === undefined) {
                next[f.name] = initialValues[f.name] ?? f.defaultValue ?? (f.type === 'chips' ? [] : '');
              }
            }
            return next;
          });
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [formKey]);

  const setField = (name, val) => {
    setValues((prev) => ({ ...prev, [name]: val }));
    if (error) setError('');
  };

  const toggleChip = (name, chip) => {
    setValues((prev) => {
      const current = Array.isArray(prev[name]) ? prev[name] : [];
      const exists = current.includes(chip);
      return {
        ...prev,
        [name]: exists ? current.filter((c) => c !== chip) : [...current, chip],
      };
    });
  };

  const resolveOptions = (field) => {
    if (field.optionKey && Array.isArray(masterOptions[field.optionKey]) && masterOptions[field.optionKey].length > 0) {
      return masterOptions[field.optionKey];
    }
    return Array.isArray(field.options) ? field.options : [];
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    for (const f of resolvedFields) {
      if (f.required) {
        const val = values[f.name];
        const empty = Array.isArray(val) ? val.length === 0 : String(val ?? '').trim() === '';
        if (empty) {
          setError(`${f.label || f.name} is required.`);
          return;
        }
      }
    }
    await onSubmit?.(values);
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {error ? (
        <div style={{ padding: '10px 12px', borderRadius: 8, background: 'rgba(239,68,68,0.14)', color: '#f87171', fontSize: 13 }}>
          {error}
        </div>
      ) : null}

      {resolvedFields.map((field) => {
        const opts = resolveOptions(field);
        const val = values[field.name];

        return (
          <div key={field.name} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {field.label ? (
              <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>
                {field.label}{field.required ? ' *' : ''}
              </label>
            ) : null}

            {field.type === 'textarea' ? (
              <textarea
                className="search-input"
                rows={field.rows || 3}
                placeholder={field.placeholder || ''}
                value={val}
                onChange={(e) => setField(field.name, e.target.value)}
                style={{ width: '100%', resize: 'vertical' }}
              />
            ) : field.type === 'select' ? (
              <select
                className="search-input"
                value={val}
                onChange={(e) => setField(field.name, e.target.value)}
                style={{ width: '100%' }}
              >
                {opts.map((opt) => {
                  const optVal = typeof opt === 'object' ? (opt.id ?? opt.value ?? opt.label) : opt;
                  const optLbl = typeof opt === 'object' ? (opt.label ?? opt.name ?? optVal) : opt;
                  return (
                    <option key={optVal} value={optVal}>
                      {optLbl}
                    </option>
                  );
                })}
              </select>
            ) : field.type === 'chips' ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {opts.map((opt) => {
                  const optVal = typeof opt === 'object' ? (opt.id ?? opt.label) : opt;
                  const selected = Array.isArray(val) && val.includes(optVal);
                  return (
                    <button
                      type="button"
                      key={optVal}
                      onClick={() => toggleChip(field.name, optVal)}
                      className={`sub-pill ${selected ? 'selected' : ''}`}
                      style={{
                        padding: '6px 12px',
                        borderRadius: 999,
                        border: '1px solid var(--border-color)',
                        background: selected ? 'var(--primary-accent)' : 'transparent',
                        color: selected ? '#fff' : 'var(--text-secondary)',
                        fontSize: 12,
                        fontWeight: 600,
                      }}
                    >
                      {optVal}
                    </button>
                  );
                })}
              </div>
            ) : (
              <input
                type={field.type || 'text'}
                className="search-input"
                min={field.min}
                max={field.max}
                placeholder={field.placeholder || ''}
                value={val}
                onChange={(e) =>
                  setField(
                    field.name,
                    field.type === 'number' ? Number(e.target.value) : e.target.value
                  )
                }
                style={{ width: '100%' }}
              />
            )}
          </div>
        );
      })}

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
        {onCancel ? (
          <button type="button" className="btn" onClick={onCancel} disabled={submitting}>
            Cancel
          </button>
        ) : null}
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  );
}
