import React, { useState, useEffect, useMemo } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { Utensils, Plus, Search, Edit2, Trash2, X } from 'lucide-react';
import Modal from '../../components/common/Modal';
import {
  useDynamicFieldTemplate,
  DynamicFieldSection,
  customFieldsArrayToMap,
  mapToCustomFieldsArray
} from '../../components/common/DynamicFieldBuilder';
import { toast } from 'react-toastify';

const DEFAULT_FOOD_FIELDS = [
  { key: 'calories', label: 'Calories (kcal)', type: 'number' },
  { key: 'protein', label: 'Protein (g)', type: 'number' },
  { key: 'carbs', label: 'Carbs (g)', type: 'number' },
  { key: 'fat', label: 'Fat (g)', type: 'number' },
  { key: 'serving', label: 'Serving Size', type: 'text' },
  { key: 'notes', label: 'Benefits / Notes', type: 'textarea' }
];

const DietLibraryPage = () => {
  const { authHeaders, user } = useAdminAuth();

  const template = useDynamicFieldTemplate(
    `gymsync_food_fields_${user?._id || user?.id || 'trainer'}`,
    DEFAULT_FOOD_FIELDS
  );

  const [foods, setFoods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingFood, setEditingFood] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [name, setName] = useState('');
  const [customValues, setCustomValues] = useState({});

  const fetchFoods = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/foods/search?limit=150', {
        headers: authHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        const list = data.foods || (Array.isArray(data) ? data : []);
        setFoods(list);
      }
    } catch (err) {
      console.error('Fetch foods error:', err);
      toast.error('Failed to load food library');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFoods();
  }, []);

  const openCreateModal = () => {
    setEditingFood(null);
    setName('');
    setCustomValues({});
    setShowModal(true);
  };

  const openEditModal = (food) => {
    setEditingFood(food);
    setName(food.name || food.simpleName || '');
    const savedMap = customFieldsArrayToMap(food.customFields);

    // Fallback for seeded foods without customFields
    if (Object.keys(savedMap).length === 0) {
      if (food.calories) savedMap['Calories (kcal)'] = String(food.calories);
      if (food.protein) savedMap['Protein (g)'] = String(food.protein);
      if (food.carbs) savedMap['Carbs (g)'] = String(food.carbs);
      if (food.fat) savedMap['Fat (g)'] = String(food.fat);
      if (food.portionLabel || food.typicalServing?.grams) {
        savedMap['Serving Size'] = food.portionLabel || `${food.typicalServing.grams}g`;
      }
      if (food.benefits || food.healthyTip) {
        savedMap['Benefits / Notes'] = food.benefits || food.healthyTip;
      }
    }
    setCustomValues(savedMap);
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return toast.warning('Food name is required');

    try {
      setSubmitting(true);
      const customFieldsArr = mapToCustomFieldsArray(template.fields, customValues);

      const url = editingFood ? `/api/foods/${editingFood._id}` : '/api/foods';
      const method = editingFood ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders()
        },
        body: JSON.stringify({
          name: name.trim(),
          customFields: customFieldsArr
        })
      });

      if (res.ok) {
        toast.success(editingFood ? 'Food item updated!' : 'Food item added to library!');
        setShowModal(false);
        fetchFoods();
      } else {
        const errData = await res.json().catch(() => ({}));
        toast.error(errData.message || errData.error || 'Failed to save food item');
      }
    } catch {
      toast.error('Network error saving food item');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (food) => {
    const label = food.name || food.simpleName || 'this food';
    if (!window.confirm(`Delete "${label}" from the Food Library?`)) return;

    try {
      const res = await fetch(`/api/foods/${food._id}`, {
        method: 'DELETE',
        headers: authHeaders()
      });

      if (res.ok) {
        toast.success('Food item deleted');
        setFoods(prev => prev.filter(f => f._id !== food._id));
      } else {
        const errData = await res.json().catch(() => ({}));
        toast.error(errData.message || 'Failed to delete food item');
      }
    } catch {
      toast.error('Network error deleting food item');
    }
  };

  const filteredFoods = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return foods;
    return foods.filter(f => {
      const inName = (f.name || f.simpleName || '').toLowerCase().includes(q);
      const inCat = (f.category || '').toLowerCase().includes(q);
      const inCustom = Array.isArray(f.customFields) && f.customFields.some(
        cf => (cf.label || '').toLowerCase().includes(q) || (cf.value || '').toLowerCase().includes(q)
      );
      return inName || inCat || inCustom;
    });
  }, [foods, search]);

  const getDisplayFields = (food) => {
    if (Array.isArray(food.customFields) && food.customFields.length > 0) {
      return food.customFields.filter(f => String(f.value || '').trim() !== '');
    }
    const fallback = [];
    if (food.portionLabel) fallback.push({ label: 'Serving', value: food.portionLabel });
    if (food.benefits || food.healthyTip) fallback.push({ label: 'Notes', value: food.benefits || food.healthyTip });
    return fallback;
  };

  return (
    <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: '24px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 800, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Utensils size={26} color="#10b981" /> Food Library
          </h1>
          <p style={{ margin: '6px 0 0 0', color: '#94a3b8', fontSize: '0.9rem' }}>
            Simple, dynamic food & nutrition library. Customize your own fields once and reuse them for every food item.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={openCreateModal}
            style={{
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              color: '#fff',
              border: 'none',
              padding: '10px 18px',
              borderRadius: '10px',
              fontWeight: 700,
              fontSize: '0.9rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <Plus size={18} /> Add Food Item
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div style={{
        background: '#111827',
        border: '1px solid #1f2937',
        borderRadius: '14px',
        padding: '16px',
        marginBottom: '20px',
        display: 'flex',
        gap: '12px',
        alignItems: 'center'
      }}>
        <div style={{ flex: 1, position: 'relative' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
          <input
            type="text"
            placeholder="Search foods by name or custom field..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              width: '100%',
              background: '#1e293b',
              border: '1px solid #334155',
              borderRadius: '8px',
              padding: '9px 36px 9px 36px',
              color: '#f8fafc',
              fontSize: '0.9rem'
            }}
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
            >
              <X size={15} />
            </button>
          )}
        </div>
        <span style={{ color: '#94a3b8', fontSize: '0.85rem', whiteSpace: 'nowrap' }}>
          {filteredFoods.length} items
        </span>
      </div>

      {/* Food Cards */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '60px 0', color: '#94a3b8' }}>Loading Food Library...</div>
      ) : filteredFoods.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 20px', background: '#111827', borderRadius: '14px', border: '1px solid #1f2937' }}>
          <p style={{ color: '#94a3b8', marginBottom: '14px' }}>No food items found.</p>
          <button className="btn btn-primary btn-sm" onClick={openCreateModal}>
            <Plus size={15} style={{ marginRight: '5px' }} /> Add First Food Item
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px' }}>
          {filteredFoods.map(food => {
            const displayFields = getDisplayFields(food);
            return (
              <div
                key={food._id}
                style={{
                  background: '#111827',
                  border: '1px solid #1f2937',
                  borderRadius: '14px',
                  padding: '18px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '12px'
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '10px' }}>
                    <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#f8fafc' }}>
                      {food.name || food.simpleName}
                    </h3>
                    {food.calories > 0 && (
                      <span style={{
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        padding: '3px 9px',
                        borderRadius: '9999px',
                        background: 'rgba(245, 158, 11, 0.15)',
                        color: '#fbbf24',
                        whiteSpace: 'nowrap'
                      }}>
                        {food.calories} kcal
                      </span>
                    )}
                  </div>

                  {/* Quick Macro Pill Row if macros exist */}
                  {(food.protein > 0 || food.carbs > 0 || food.fat > 0) && (
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
                      <span style={{ fontSize: '0.75rem', color: '#60a5fa', background: 'rgba(59, 130, 246, 0.12)', padding: '2px 8px', borderRadius: '6px', fontWeight: 600 }}>
                        P: {food.protein || 0}g
                      </span>
                      <span style={{ fontSize: '0.75rem', color: '#34d399', background: 'rgba(16, 185, 129, 0.12)', padding: '2px 8px', borderRadius: '6px', fontWeight: 600 }}>
                        C: {food.carbs || 0}g
                      </span>
                      <span style={{ fontSize: '0.75rem', color: '#f87171', background: 'rgba(239, 68, 68, 0.12)', padding: '2px 8px', borderRadius: '6px', fontWeight: 600 }}>
                        F: {food.fat || 0}g
                      </span>
                    </div>
                  )}

                  {displayFields.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {displayFields.slice(0, 5).map((f, idx) => (
                        <div key={idx} style={{ fontSize: '0.82rem', color: '#cbd5e1', lineHeight: 1.4 }}>
                          <span style={{ color: '#94a3b8', fontWeight: 600 }}>{f.label}: </span>
                          <span>{String(f.value).length > 100 ? `${String(f.value).slice(0, 100)}...` : f.value}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', borderTop: '1px solid #1f2937', paddingTop: '12px' }}>
                  <button
                    onClick={() => openEditModal(food)}
                    className="btn btn-outline btn-sm"
                    style={{ display: 'flex', alignItems: 'center', gap: '5px' }}
                  >
                    <Edit2 size={14} /> Edit
                  </button>
                  <button
                    onClick={() => handleDelete(food)}
                    style={{
                      background: 'rgba(239, 68, 68, 0.12)',
                      color: '#f87171',
                      border: '1px solid rgba(239, 68, 68, 0.3)',
                      borderRadius: '6px',
                      padding: '5px 10px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px'
                    }}
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Simple Dynamic Food Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingFood ? 'Edit Food Item' : 'Add Food to Library'}
        maxWidth="660px"
      >
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '6px' }}>
              Food Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Boiled Eggs, Daal Chana, Chicken Breast..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={{
                width: '100%',
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '8px',
                padding: '9px 12px',
                color: '#f8fafc',
                fontSize: '0.92rem'
              }}
            />
          </div>

          <DynamicFieldSection
            title="Your Food Fields"
            template={template}
            valuesMap={customValues}
            onChangeValue={(label, val) => setCustomValues(prev => ({ ...prev, [label]: val }))}
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
            <button type="button" className="btn btn-outline" onClick={() => setShowModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : editingFood ? 'Update Food' : 'Save Food'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default DietLibraryPage;
