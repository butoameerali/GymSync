import React, { useState } from 'react';
import { toast } from 'react-toastify';
import Modal from '../../components/common/Modal';
import DynamicForm from '../../components/common/DynamicForm';

const EQUIPMENT_FIELDS = [
  { name: 'name', label: 'Machine / Equipment Name', type: 'text', required: true, placeholder: 'e.g., Squat Rack, Treadmill' },
  { name: 'category', label: 'Category', type: 'select', optionKey: 'gymEquipmentCategories' },
  { name: 'quantity', label: 'Quantity', type: 'number', min: 1, defaultValue: 1 },
  { name: 'status', label: 'Status', type: 'select', optionKey: 'gymEquipmentStatuses' },
  { name: 'notes', label: 'Notes (Optional)', type: 'textarea', rows: 2, placeholder: 'Brand, weight range, or maintenance notes...' },
];

const AddEquipmentModal = ({ isOpen, onClose, gymId, existingEquipment = [], onEquipmentUpdated }) => {
  const [isSaving, setIsSaving] = useState(false);
  const token = localStorage.getItem('gymsync_token') || '';

  const handleSubmit = async (values) => {
    setIsSaving(true);
    try {
      const newEquipmentItem = {
        name: String(values.name || '').trim(),
        category: values.category || 'Strength Machine',
        quantity: Math.max(1, parseInt(values.quantity, 10) || 1),
        status: values.status || 'Available',
        notes: String(values.notes || '').trim(),
      };

      const updatedList = [
        ...existingEquipment.map((eq) => ({
          name: eq.name,
          category: eq.category,
          quantity: eq.quantity,
          status: eq.status,
          notes: eq.notes || '',
        })),
        newEquipmentItem,
      ];

      const res = await fetch('/api/gym-owner/equipment', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ gymId, equipmentStatus: updatedList }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to add machine/equipment');

      toast.success(`🏋️ ${newEquipmentItem.name} added to your gym equipment!`);
      onEquipmentUpdated?.(data.equipmentStatus || updatedList);
      onClose();
    } catch (err) {
      toast.error(err.message || 'Error saving equipment');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add Gym Equipment" maxWidth="480px">
      <DynamicForm
        formKey="equipment_form"
        fields={EQUIPMENT_FIELDS}
        onSubmit={handleSubmit}
        onCancel={onClose}
        submitLabel="Add Equipment"
        submitting={isSaving}
      />
    </Modal>
  );
};

export default AddEquipmentModal;
