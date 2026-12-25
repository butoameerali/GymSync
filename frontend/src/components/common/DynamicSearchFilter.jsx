import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Loader,
  MapPin,
  SlidersHorizontal,
  Sparkles,
  Users,
  Building2,
  FileText,
  Dumbbell,
  X
} from 'lucide-react';
import useSearchFilters from '../../hooks/useSearchFilters';
import { countActiveFilters } from './filterUtils';
import { getAuthHeaders } from '../../utils/roleUtils';

const CATEGORY_ICONS = {
  users: Users,
  gyms: Building2,
  posts: FileText,
  programs: Dumbbell,
};

const DynamicSearchFilterDialog = ({
  onClose,
  activeTab,
  filters,
  counts = {},
  hasResults = false,
  onApply,
  onReset,
}) => {
  const config = useSearchFilters();
  const [draftTab, setDraftTab] = useState(activeTab || 'all');
  const [draft, setDraft] = useState(filters || {});
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiStatus, setAiStatus] = useState('');
  const [aiChips, setAiChips] = useState([]);

  useEffect(() => {
    const onEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [onClose]);

  const categories = useMemo(
    () => (config.categories || []).filter((c) => c.enabled !== false),
    [config.categories]
  );

  const visibleGroups = useMemo(() => {
    const groups = Array.isArray(config.groups) ? config.groups : [];
    return groups
      .filter((g) => g.enabled !== false)
      .filter((g) => !Array.isArray(g.appliesTo) || g.appliesTo.includes(draftTab))
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  }, [config.groups, draftTab]);

  const updateField = (key, value) => setDraft((prev) => ({ ...prev, [key]: value }));

  const handleAiParse = async (e) => {
    e?.preventDefault?.();
    const prompt = aiPrompt.trim();
    if (!prompt) return;
    setAiLoading(true);
    setAiStatus('');
    try {
      const res = await fetch('/api/search/ai-parse', {
        method: 'POST',
        headers: { ...getAuthHeaders(false), 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'AI filter failed');
      if (data.type) setDraftTab(data.type);
      if (data.filters && typeof data.filters === 'object') {
        setDraft((prev) => ({ ...prev, ...data.filters }));
      }
      setAiChips(Array.isArray(data.appliedChips) ? data.appliedChips : []);
      setAiStatus(data.summary || 'Filters updated from your prompt');
    } catch (err) {
      setAiStatus(err.message || 'Could not parse prompt');
    } finally {
      setAiLoading(false);
    }
  };

  const handleRemoveAiChip = (chip, idx) => {
    setAiChips((prev) => prev.filter((_, i) => i !== idx));
    const key = typeof chip === 'object' ? chip?.key : null;
    if (!key) return;
    if (key === 'type') {
      setDraftTab('all');
    } else {
      setDraft((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const totalDraftCount = countActiveFilters(draft) + (draftTab !== 'all' ? 1 : 0);

  const handleApply = () => {
    onApply(draftTab, draft);
    onClose();
  };

  const handleReset = () => {
    onReset();
    onClose();
  };

  return (
    <div className="dsf-backdrop" onClick={onClose}>
      <div className="dsf-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Dynamic Search Filters">
        <div className="dsf-header">
          <div className="dsf-title-wrap">
            <div className="dsf-title-icon">
              <SlidersHorizontal size={16} />
            </div>
            <div>
              <h3 className="dsf-title">Smart Search & Filters</h3>
              <p className="dsf-subtitle">Choose a category or describe what you want</p>
            </div>
          </div>
          <button type="button" className="dsf-close-btn" onClick={onClose} aria-label="Close filters">
            <X size={17} />
          </button>
        </div>

        <div className="dsf-body">
          {/* AI Smart Filter */}
          {config.aiEnabled !== false && (
            <form className="dsf-ai-box" onSubmit={handleAiParse}>
              <span className="dsf-ai-label">
                <Sparkles size={13} />
                AI Smart Filter
              </span>
              <div className="dsf-ai-row">
                <input
                  type="text"
                  className="dsf-ai-input"
                  placeholder="e.g. ladies gym in Clifton under 5000, or beginner weight loss..."
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                />
                <button type="submit" className="dsf-ai-btn" disabled={aiLoading || !aiPrompt.trim()}>
                  {aiLoading ? <Loader size={14} className="spin" /> : <Sparkles size={14} />}
                  <span>Auto-Fill</span>
                </button>
              </div>
              {aiStatus && <div className="dsf-ai-status">{aiStatus}</div>}
              {aiChips.length > 0 && (
                <div className="dsf-pills" style={{ marginTop: '8px' }}>
                  {aiChips.map((chip, idx) => {
                    const label = typeof chip === 'string' ? chip : (chip?.label || `${chip?.key}: ${chip?.value}`);
                    return (
                      <span
                        key={`${typeof chip === 'object' ? chip?.key : chip}-${idx}`}
                        className="dsf-pill active"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                      >
                        <span>{label}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveAiChip(chip, idx)}
                          aria-label={`Remove ${label} filter`}
                          style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: 0, display: 'inline-flex', alignItems: 'center' }}
                        >
                          <X size={12} />
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}
            </form>
          )}

          {/* Category Selector INSIDE Filter */}
          <div className="dsf-section">
            <span className="dsf-section-label">Search In</span>
            <div className="dsf-pills">
              {categories.map((cat) => {
                const Icon = CATEGORY_ICONS[cat.id];
                const isSelected = draftTab === cat.id;
                const count = counts[cat.id];
                return (
                  <button
                    key={cat.id}
                    type="button"
                    className={`dsf-pill ${isSelected ? 'active' : ''}`}
                    onClick={() => setDraftTab(cat.id)}
                  >
                    {Icon && <Icon size={13} />}
                    <span>{cat.label}</span>
                    {hasResults && typeof count === 'number' && (
                      <span className="dsf-pill-count">{count}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Admin-Managed Dynamic Filter Groups */}
          {visibleGroups.map((group) => {
            if (group.type === 'pills') {
              return (
                <div key={group.id} className="dsf-section">
                  <span className="dsf-section-label">{group.label}</span>
                  <div className="dsf-pills">
                    {(group.options || []).map((opt) => {
                      const label = typeof opt === 'string' ? opt : opt.label;
                      const value = typeof opt === 'string' ? opt : (opt.value ?? '');
                      const currentVal = draft[group.id] ?? '';
                      const isSelected = typeof opt === 'string'
                        ? String(currentVal).toLowerCase() === value.toLowerCase()
                        : currentVal === value;
                      return (
                        <button
                          key={`${group.id}-${label}`}
                          type="button"
                          className={`dsf-pill ${isSelected ? 'active' : ''}`}
                          onClick={() => updateField(group.id, typeof opt === 'string' && isSelected ? '' : value)}
                        >
                          {isSelected && <Check size={13} />}
                          <span>{typeof opt === 'string' && group.id === 'tag' ? `#${label}` : label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            }

            if (group.type === 'toggles') {
              return (
                <div key={group.id} className="dsf-section">
                  <span className="dsf-section-label">{group.label}</span>
                  <div className="dsf-pills">
                    {(group.options || []).map((opt) => {
                      const key = opt.key;
                      const isSelected = Boolean(draft[key]);
                      return (
                        <button
                          key={key}
                          type="button"
                          className={`dsf-pill ${isSelected ? 'active' : ''}`}
                          onClick={() => updateField(key, !isSelected)}
                        >
                          {isSelected && <Check size={13} />}
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            }

            if (group.type === 'range') {
              const minKey = group.minKey || 'minPrice';
              const maxKey = group.maxKey || 'maxPrice';
              return (
                <div key={group.id} className="dsf-section">
                  <span className="dsf-section-label">{group.label}</span>
                  <div className="dsf-range-row">
                    <input
                      type="number"
                      min="0"
                      className="dsf-input"
                      placeholder="Min (e.g. 1500)"
                      value={draft[minKey] ?? ''}
                      onChange={(e) => updateField(minKey, e.target.value)}
                    />
                    <input
                      type="number"
                      min="0"
                      className="dsf-input"
                      placeholder="Max (e.g. 6000)"
                      value={draft[maxKey] ?? ''}
                      onChange={(e) => updateField(maxKey, e.target.value)}
                    />
                  </div>
                  {(group.options || []).length > 0 && (
                    <div className="dsf-pills">
                      {group.options.map((preset) => {
                        const isSelected =
                          String(draft[minKey] ?? '') === String(preset.min ?? '') &&
                          String(draft[maxKey] ?? '') === String(preset.max ?? '');
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            className={`dsf-pill ${isSelected ? 'active' : ''}`}
                            onClick={() => {
                              setDraft((prev) => ({
                                ...prev,
                                [minKey]: isSelected ? '' : (preset.min ?? ''),
                                [maxKey]: isSelected ? '' : (preset.max ?? ''),
                              }));
                            }}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            if (group.type === 'text_pills') {
              return (
                <div key={group.id} className="dsf-section">
                  <span className="dsf-section-label">{group.label}</span>
                  <input
                    type="text"
                    className="dsf-input"
                    placeholder={group.placeholder || `Filter by ${group.label.toLowerCase()}...`}
                    value={draft[group.id] ?? ''}
                    onChange={(e) => updateField(group.id, e.target.value)}
                  />
                  <div className="dsf-pills">
                    {(group.options || []).map((opt) => {
                      const val = typeof opt === 'string' ? opt : opt.value;
                      const label = typeof opt === 'string' ? opt : opt.label;
                      const isSelected = String(draft[group.id] || '').toLowerCase() === String(val).toLowerCase();
                      return (
                        <button
                          key={label}
                          type="button"
                          className={`dsf-pill ${isSelected ? 'active' : ''}`}
                          onClick={() => updateField(group.id, isSelected ? '' : val)}
                        >
                          <MapPin size={12} />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            }

            return null;
          })}
        </div>

        <div className="dsf-footer">
          <button type="button" className="dsf-reset-btn" onClick={handleReset}>
            Reset All
          </button>
          <button type="button" className="dsf-apply-btn" onClick={handleApply}>
            Apply Filters {totalDraftCount > 0 ? `(${totalDraftCount})` : ''}
          </button>
        </div>
      </div>
    </div>
  );
};

const DynamicSearchFilter = ({ isOpen, ...props }) => {
  if (!isOpen) return null;
  return <DynamicSearchFilterDialog {...props} />;
};

export default DynamicSearchFilter;
