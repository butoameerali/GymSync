import Payment from '../models/Payment.js';

/**
 * Compute real-time occupancy & lock status for each configured time slot of a facility.
 * - OpenAccess: members can share the area up to maxCapacity without exclusive lock.
 * - SlotLocked: once a booking is confirmed (or owner manually locks it), isLocked = true and no one else can book it.
 */
export async function getFacilitySlotsAvailability(gym) {
  const slots = (gym?.timeSlots || []).filter((s) => s.isActive !== false);
  if (slots.length === 0) return [];

  const isSlotLockedMode = gym?.bookingMode === 'SlotLocked';
  const now = new Date();
  const payments = await Payment.find({
    $or: [{ gymId: gym._id }, { gymName: gym.name }],
    paymentType: 'GymMembership',
    status: { $in: ['Completed', 'PendingApproval', 'PendingCash'] },
    timeSlot: { $exists: true, $ne: '' }
  })
    .select('timeSlot timeSlotId status membershipExpiresAt')
    .lean();

  return slots.map((slot) => {
    const slotIdStr = String(slot._id);
    const slotLabel = String(slot.label || '').trim().toLowerCase();

    let confirmedCount = 0;
    let pendingCount = 0;

    for (const p of payments) {
      const matchesId = p.timeSlotId && String(p.timeSlotId) === slotIdStr;
      const matchesLabel = p.timeSlot && String(p.timeSlot).trim().toLowerCase() === slotLabel;
      if (!matchesId && !matchesLabel) continue;

      if (p.status === 'Completed') {
        if (!p.membershipExpiresAt || new Date(p.membershipExpiresAt) >= now) {
          confirmedCount += 1;
        }
      } else {
        pendingCount += 1;
      }
    }

    const maxCapacity = Math.max(1, Number(slot.maxCapacity) || 1);
    const manualLocked = Boolean(slot.isLocked);
    const capacityReached = confirmedCount >= maxCapacity;
    const isLocked = manualLocked || (isSlotLockedMode && confirmedCount >= 1) || capacityReached;
    const availableSpots = isLocked ? 0 : Math.max(0, maxCapacity - confirmedCount);

    return {
      _id: slot._id,
      id: slot._id,
      label: slot.label,
      startTime: slot.startTime || '',
      endTime: slot.endTime || '',
      maxCapacity,
      confirmedCount,
      pendingCount,
      availableSpots,
      isLocked,
      manualLocked,
      lockedByNote: slot.lockedByNote || '',
      isFull: isLocked || capacityReached
    };
  });
}

export async function checkSlotAvailability(gym, { timeSlotId, timeSlot }) {
  const slots = (gym?.timeSlots || []).filter((s) => s.isActive !== false);
  if (slots.length === 0) {
    return null;
  }

  const allAvailability = await getFacilitySlotsAvailability(gym);
  const match = allAvailability.find((s) => {
    if (timeSlotId && String(s._id) === String(timeSlotId)) return true;
    if (timeSlot && s.label.toLowerCase() === String(timeSlot).trim().toLowerCase()) return true;
    return false;
  });

  return match || undefined;
}
