import React, { useState, useEffect, useCallback } from 'react';
import { Search, ArrowLeft, ChevronRight, Utensils, X, AlertCircle, RefreshCw } from 'lucide-react';
import foodLogService from './foodLogService';

export const FoodLibraryView = ({ onLogFoodDirectly } = {}) => {
  const [foods, setFoods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFood, setSelectedFood] = useState(null);

  const loadFoods = useCallback(async (q = '') => {
    setLoading(true);
    setError('');
    try {
      const data = await foodLogService.searchFoods({ q: q.trim(), limit: 150 });
      setFoods(Array.isArray(data?.foods) ? data.foods : []);
    } catch (err) {
      setFoods([]);
      setError(err?.message || 'Could not load the Food Library. Please check your connection.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadFoods(searchQuery);
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery, loadFoods]);

  // ── DETAIL VIEW WHEN USER CLICKS A FOOD NAME ──
  if (selectedFood) {
    const dynamicFields = Array.isArray(selectedFood.customFields)
      ? selectedFood.customFields.filter(f => String(f?.label || '').trim())
      : [];

    // Fallback for legacy seeded items that don't have customFields yet
    const legacyFields = dynamicFields.length === 0
      ? [
          selectedFood.calories ? { label: 'Calories', value: `${selectedFood.calories} kcal` } : null,
          selectedFood.protein ? { label: 'Protein', value: `${selectedFood.protein} g` } : null,
          selectedFood.carbs ? { label: 'Carbs', value: `${selectedFood.carbs} g` } : null,
          selectedFood.fat ? { label: 'Fat', value: `${selectedFood.fat} g` } : null,
          selectedFood.benefits ? { label: 'Benefits', value: selectedFood.benefits } : null,
          selectedFood.howTypicallyMade ? { label: 'Preparation', value: selectedFood.howTypicallyMade } : null
        ].filter(Boolean)
      : [];

    const fieldsToRender = dynamicFields.length > 0 ? dynamicFields : legacyFields;

    return (
      <div className="glass-panel" style={{ padding: '24px', borderRadius: '16px', border: '1px solid var(--card-border)' }}>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => setSelectedFood(null)}
          aria-label="Back"
          title="Back"
          style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '8px 10px', marginBottom: '18px' }}
        >
          <ArrowLeft size={18} />
        </button>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              {selectedFood.name}
            </h2>
            {selectedFood.createdBy && (
              <p style={{ margin: '6px 0 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                Details added by <strong>{selectedFood.createdBy}</strong>
              </p>
            )}
          </div>

          {onLogFoodDirectly && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onLogFoodDirectly(selectedFood)}
            >
              Log This Food
            </button>
          )}
        </div>

        {fieldsToRender.length === 0 ? (
          <div style={{ padding: '24px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--card-border)', color: 'var(--text-secondary)' }}>
            No details have been added for this food yet.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
            {fieldsToRender.map((field, idx) => (
              <div
                key={`${field.label}-${idx}`}
                style={{
                  padding: '16px',
                  borderRadius: '12px',
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--card-border)'
                }}
              >
                <div style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#10b981', marginBottom: '6px' }}>
                  {field.label}
                </div>
                <div style={{ fontSize: '0.96rem', color: 'var(--text-primary)', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                  {field.value || '—'}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ── MAIN VIEW: CLEAN NUMBERED CLICKABLE LIST OF FOOD NAMES ──
  return (
    <div className="glass-panel" style={{ padding: '22px', borderRadius: '16px', border: '1px solid var(--card-border)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Utensils size={20} color="#10b981" /> Food Library
          </h3>
          <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Click any food name to view its full details added by our fitness trainers.
          </span>
        </div>
      </div>

      {/* Search Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          background: 'var(--bg-input)',
          border: '1px solid var(--card-border)',
          borderRadius: '12px',
          padding: '10px 14px',
          marginBottom: '18px'
        }}
      >
        <Search size={18} color="var(--text-secondary)" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search food name..."
          style={{
            flex: 1,
            background: 'transparent',
            border: 'none',
            outline: 'none',
            color: 'var(--text-primary)',
            fontSize: '0.95rem'
          }}
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: 0 }}
            aria-label="Clear search"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {loading ? (
        <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)' }}>
          Loading Food Library...
        </div>
      ) : error ? (
        <div style={{ padding: '28px 20px', textAlign: 'center', border: '1px solid rgba(239, 68, 68, 0.3)', background: 'rgba(239, 68, 68, 0.06)', borderRadius: '12px' }}>
          <AlertCircle size={24} color="#ef4444" style={{ margin: '0 auto 8px', display: 'block' }} />
          <p style={{ margin: '0 0 12px 0', color: 'var(--text-primary)', fontSize: '0.92rem' }}>{error}</p>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => loadFoods(searchQuery)}>
            <RefreshCw size={14} /> Retry
          </button>
        </div>
      ) : foods.length === 0 ? (
        <div style={{ padding: '36px 20px', textAlign: 'center', color: 'var(--text-secondary)', border: '1px dashed var(--card-border)', borderRadius: '12px' }}>
          No foods found{searchQuery ? ` matching "${searchQuery}"` : ''}.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {foods.map((food, index) => {
            const customCal = Array.isArray(food.customFields) ? food.customFields.find(f => /cal/i.test(f?.label || ''))?.value : null;
            const customProt = Array.isArray(food.customFields) ? food.customFields.find(f => /prot/i.test(f?.label || ''))?.value : null;
            const kcalText = food.calories ? `${food.calories} kcal` : (customCal || '');
            const protText = food.protein ? `${food.protein}g P` : (customProt || '');
            return (
              <button
                key={food._id || food.foodId || index}
                type="button"
                onClick={() => setSelectedFood(food)}
                style={{
                  width: '100%',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '14px 16px',
                  borderRadius: '12px',
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--card-border)',
                  color: 'var(--text-primary)',
                  fontSize: '1rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'border-color 0.15s ease, background 0.15s ease'
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <span>
                    <span style={{ color: '#10b981', marginRight: '10px', fontWeight: 700 }}>{index + 1})</span>
                    {food.name}
                  </span>
                  {kcalText && (
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, padding: '2px 8px', borderRadius: '999px', background: 'rgba(245, 158, 11, 0.14)', color: '#fbbf24' }}>
                      {kcalText}
                    </span>
                  )}
                  {protText && (
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, padding: '2px 8px', borderRadius: '999px', background: 'rgba(16, 185, 129, 0.14)', color: '#34d399' }}>
                      {protText}
                    </span>
                  )}
                </span>
                <ChevronRight size={18} color="var(--text-secondary)" style={{ flexShrink: 0 }} />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default FoodLibraryView;
