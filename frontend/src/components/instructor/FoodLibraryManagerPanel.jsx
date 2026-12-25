import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Trash2, Edit2, Search, Utensils, Sparkles, RefreshCw } from 'lucide-react';
import { toast } from 'react-toastify';
import Modal from '../common/Modal';
import ConfirmDialog from '../common/ConfirmDialog';

const FoodLibraryManagerPanel = () => {
  const [foods, setFoods] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Modal & Form state
  const [showModal, setShowModal] = useState(false);
  const [editingFood, setEditingFood] = useState(null);
  const [foodName, setFoodName] = useState('');
  const [customFields, setCustomFields] = useState([{ label: '', value: '' }]);
  const [saving, setSaving] = useState(false);

  // Delete confirmation
  const [deletingFood, setDeletingFood] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const getHeaders = (json = false) => ({
    ...(json ? { 'Content-Type': 'application/json' } : {}),
    'Authorization': `Bearer ${localStorage.getItem('gymsync_token') || ''}`
  });

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    try {
      const [foodsRes, sugRes] = await Promise.all([
        fetch(`/api/foods/search?limit=150${search.trim() ? `&q=${encodeURIComponent(search.trim())}` : ''}`),
        fetch('/api/foods/field-suggestions')
      ]);
      if (foodsRes.ok) {
        const d = await foodsRes.json();
        setFoods(Array.isArray(d?.foods) ? d.foods : []);
      }
      if (sugRes.ok) {
        const s = await sugRes.json();
        setSuggestions(Array.isArray(s?.suggestions) ? s.suggestions : []);
      }
    } catch {
      toast.error('Failed to load Food Library');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  const openCreateModal = () => {
    setEditingFood(null);
    setFoodName('');
    setCustomFields([{ label: '', value: '' }]);
    setShowModal(true);
  };

  const openEditModal = (food) => {
    setEditingFood(food);
    setFoodName(food.name || '');
    const existingFields = Array.isArray(food.customFields) && food.customFields.length > 0
      ? food.customFields.map(f => ({ label: f.label || '', value: f.value || '' }))
      : [{ label: '', value: '' }];
    setCustomFields(existingFields);
    setShowModal(true);
  };

  const handleAddFieldRow = (presetLabel = '') => {
    if (presetLabel) {
      const alreadyHas = customFields.some(
        f => f.label.trim().toLowerCase() === presetLabel.trim().toLowerCase()
      );
      if (alreadyHas) {
        toast.info(`"${presetLabel}" is already in this food's fields`);
        return;
      }
      // Fill an empty row if one exists, otherwise append
      const emptyIdx = customFields.findIndex(f => !f.label.trim() && !f.value.trim());
      if (emptyIdx !== -1) {
        setCustomFields(prev => prev.map((f, i) => (i === emptyIdx ? { ...f, label: presetLabel } : f)));
        return;
      }
    }
    setCustomFields(prev => [...prev, { label: presetLabel, value: '' }]);
  };

  const handleFieldChange = (index, key, val) => {
    setCustomFields(prev => prev.map((item, i) => (i === index ? { ...item, [key]: val } : item)));
  };

  const handleRemoveField = (index) => {
    setCustomFields(prev => (prev.length <= 1 ? [{ label: '', value: '' }] : prev.filter((_, i) => i !== index)));
  };

  const handleSaveFood = async (e) => {
    e.preventDefault();
    if (!foodName.trim()) {
      toast.warn('Food name is required');
      return;
    }

    const validFields = customFields
      .map(f => ({ label: f.label.trim(), value: f.value.trim() }))
      .filter(f => f.label.length > 0);

    setSaving(true);
    try {
      const url = editingFood ? `/api/foods/${editingFood._id || editingFood.foodId}` : '/api/foods';
      const method = editingFood ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: getHeaders(true),
        body: JSON.stringify({
          name: foodName.trim(),
          customFields: validFields
        })
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to save food');
      }

      toast.success(editingFood ? `"${foodName.trim()}" updated!` : `"${foodName.trim()}" added to Food Library!`);
      setShowModal(false);
      setEditingFood(null);
      loadLibrary();
    } catch (err) {
      toast.error(err.message || 'Error saving food');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingFood) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/foods/${deletingFood._id || deletingFood.foodId}`, {
        method: 'DELETE',
        headers: getHeaders(false)
      });
      if (!res.ok) throw new Error('Failed to delete food');
      toast.success(`"${deletingFood.name}" deleted`);
      setDeletingFood(null);
      loadLibrary();
    } catch (err) {
      toast.error(err.message || 'Error deleting food');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="glass-panel" style={{ padding: '24px', borderRadius: '18px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
        <div>
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Utensils size={20} color="#10b981" /> Food Library Management
          </h3>
          <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
            Add foods with your own custom detail fields. Any field name you create is automatically suggested for future foods.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={loadLibrary}>
            <RefreshCw size={14} /> Refresh
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreateModal}>
            <Plus size={16} /> Add Food
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="search-bar" style={{ marginBottom: '18px' }}>
        <Search size={18} color="var(--text-secondary)" />
        <input
          type="text"
          placeholder="Search foods by name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Food List */}
      {loading ? (
        <p style={{ color: 'var(--text-secondary)' }}>Loading Food Library...</p>
      ) : foods.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-secondary)', border: '1px dashed var(--card-border)', borderRadius: '12px' }}>
          <Utensils size={36} style={{ opacity: 0.35, marginBottom: '10px' }} />
          <p style={{ margin: 0 }}>No foods in the library yet. Click <strong>Add Food</strong> to create your first entry.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {foods.map((food, idx) => (
            <div
              key={food._id || food.foodId || idx}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px',
                padding: '14px 16px',
                borderRadius: '12px',
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid var(--card-border)'
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)' }}>
                  {idx + 1}) {food.name}
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '4px', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {Array.isArray(food.customFields) && food.customFields.length > 0 ? (
                    food.customFields.map((f, fIdx) => (
                      <span
                        key={fIdx}
                        style={{
                          padding: '2px 8px',
                          borderRadius: '6px',
                          background: 'rgba(16, 185, 129, 0.1)',
                          color: '#34d399'
                        }}
                      >
                        {f.label}: {f.value}
                      </span>
                    ))
                  ) : (
                    <span>Legacy / No custom fields yet</span>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => openEditModal(food)}>
                  <Edit2 size={14} /> Edit
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ color: '#ef4444', borderColor: 'rgba(239,68,68,0.4)' }}
                  onClick={() => setDeletingFood(food)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Food Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingFood ? `Edit Food: ${editingFood.name}` : 'Add New Food to Library'}
      >
        <form onSubmit={handleSaveFood} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}>
              Food Name
            </label>
            <input
              type="text"
              required
              className="search-input"
              placeholder="e.g. Boil Egg, Fish, Chicken Soup, Meat"
              value={foodName}
              onChange={(e) => setFoodName(e.target.value)}
            />
          </div>

          {/* Reusable Field Name Suggestions */}
          {suggestions.length > 0 && (
            <div style={{ padding: '12px', borderRadius: '10px', background: 'rgba(59, 130, 246, 0.08)', border: '1px solid rgba(59, 130, 246, 0.25)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', fontWeight: 700, color: '#60a5fa', marginBottom: '8px' }}>
                <Sparkles size={14} /> Reuse Previously Created Fields (Click to Add)
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {suggestions.map((label) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => handleAddFieldRow(label)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '16px',
                      fontSize: '0.76rem',
                      fontWeight: 600,
                      border: '1px solid rgba(59, 130, 246, 0.35)',
                      background: 'rgba(59, 130, 246, 0.14)',
                      color: '#93c5fd',
                      cursor: 'pointer'
                    }}
                  >
                    + {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Dynamic Custom Fields */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                Food Details (Trainer-Defined Fields)
              </label>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => handleAddFieldRow('')}
              >
                <Plus size={14} /> Add Field
              </button>
            </div>

            <datalist id="food-field-suggestions-list">
              {suggestions.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '280px', overflowY: 'auto' }}>
              {customFields.map((field, idx) => (
                <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr auto', gap: '8px', alignItems: 'center' }}>
                  <input
                    type="text"
                    list="food-field-suggestions-list"
                    className="search-input"
                    placeholder="Field name (e.g. Protein)"
                    value={field.label}
                    onChange={(e) => handleFieldChange(idx, 'label', e.target.value)}
                  />
                  <input
                    type="text"
                    className="search-input"
                    placeholder="Detail / value (e.g. 6g per egg)"
                    value={field.value}
                    onChange={(e) => handleFieldChange(idx, 'value', e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ color: '#ef4444', borderColor: 'rgba(239,68,68,0.35)', padding: '8px' }}
                    onClick={() => handleRemoveField(idx)}
                    title="Remove field"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
            <button type="button" className="btn btn-outline" onClick={() => setShowModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingFood ? 'Save Changes' : 'Save Food'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingFood)}
        onClose={() => setDeletingFood(null)}
        onConfirm={handleConfirmDelete}
        title={`Delete ${deletingFood?.name}`}
        message={`Are you sure you want to remove "${deletingFood?.name}" from the Food Library?`}
        confirmText="Delete"
        isDanger={true}
        loading={isDeleting}
      />
    </div>
  );
};

export default FoodLibraryManagerPanel;
