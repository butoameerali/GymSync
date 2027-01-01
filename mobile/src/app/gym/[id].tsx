import { Image } from 'expo-image';
import { Stack, useLocalSearchParams } from 'expo-router';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  Star,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  AppButton,
  EmptyState,
  FilterChip,
  FormField,
  LoadingView,
  ModalSheet,
  StatusBadge,
  SurfaceCard,
} from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/use-theme';
import { apiGet, apiPost, getSafeImageUrl } from '../../services/api';
import { formatCurrency, formatShortDate, todayIsoDate } from '../../utils/format';

interface TimeSlot {
  _id?: string;
  id?: string;
  label: string;
  startTime?: string;
  endTime?: string;
  maxCapacity?: number;
  confirmedCount?: number;
  availableSpots?: number;
  isLocked?: boolean;
  isFull?: boolean;
}

interface ReviewItem {
  _id?: string;
  userName?: string;
  rating: number;
  comment?: string;
  createdAt?: string;
}

interface GymDetail {
  _id: string;
  name: string;
  gymType?: string;
  description?: string;
  address?: string;
  city?: string;
  location?: string;
  contactPhone?: string;
  openingHours?: string;
  monthlyFee?: number;
  yearlyFee?: number;
  admissionFee?: number;
  securityDeposit?: number;
  hourlyRate?: number;
  bookingMode?: string;
  offersYearlyPlan?: boolean;
  facilities?: string[];
  equipmentStatus?: Array<{ name?: string; category?: string; status?: string }>;
  photos?: string[];
  coverPhoto?: string;
  photoUrl?: string;
  timeSlots?: TimeSlot[];
  reviews?: ReviewItem[];
  averageRating?: number;
  canReview?: boolean;
  trainerPolicy?: {
    guidanceTrainer?: boolean;
    personalTrainer?: boolean;
    personalTrainerMonthlyFee?: number;
  };
}

const PAYMENT_METHODS = ['JazzCash', 'Easypaisa', 'BankTransfer', 'Cash'] as const;

export default function GymDetailsScreen() {
  const colors = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, userName, isGuest } = useAuth();

  const [gym, setGym] = useState<GymDetail | null>(null);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [loading, setLoading] = useState(true);

  // Booking modal
  const [joinOpen, setJoinOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<'Monthly' | 'Yearly'>('Monthly');
  const [bookingDate, setBookingDate] = useState(todayIsoDate());
  const [selectedSlotIds, setSelectedSlotIds] = useState<string[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<(typeof PAYMENT_METHODS)[number]>('JazzCash');
  const [txRef, setTxRef] = useState('');
  const [phone, setPhone] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [submittingJoin, setSubmittingJoin] = useState(false);

  // Tour modal
  const [tourOpen, setTourOpen] = useState(false);
  const [tourDate, setTourDate] = useState(
    new Date(Date.now() + 86400000).toISOString().split('T')[0]
  );
  const [tourSlot, setTourSlot] = useState('10:00 AM');
  const [tourPhone, setTourPhone] = useState('');
  const [tourNote, setTourNote] = useState('');
  const [submittingTour, setSubmittingTour] = useState(false);

  // Review
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadGym = useCallback(async () => {
    if (!id) {
      setLoading(false);
      return;
    }
    try {
      const [g, sRes] = await Promise.all([
        apiGet<GymDetail>(`/gyms/${id}`),
        apiGet<{ slots?: TimeSlot[] } | TimeSlot[]>(`/gyms/${id}/slots`).catch(() => []),
      ]);
      setGym(g);
      const slotList = Array.isArray(sRes)
        ? sRes
        : Array.isArray(sRes?.slots)
        ? sRes.slots
        : Array.isArray(g.timeSlots)
        ? g.timeSlots
        : [];
      setSlots(slotList);
    } catch {
      setGym(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadGym();
  }, [loadGym]);

  const isHourly = Boolean(gym?.bookingMode === 'SlotLocked' && Number(gym?.hourlyRate) > 0);
  const availableSlots = useMemo(() => slots.filter((s) => !s.isLocked && !s.isFull), [slots]);
  const selectedSlotObjs = useMemo(
    () => availableSlots.filter((s) => selectedSlotIds.includes(String(s._id || s.id))),
    [availableSlots, selectedSlotIds]
  );

  const totalAmount = useMemo(() => {
    if (!gym) return 0;
    if (isHourly) {
      return Number(gym.hourlyRate || 0) * Math.max(1, selectedSlotObjs.length);
    }
    const base =
      selectedPlan === 'Yearly' && gym.offersYearlyPlan
        ? Number(gym.yearlyFee || (gym.monthlyFee || 0) * 12)
        : Number(gym.monthlyFee || 0);
    return Number(gym.admissionFee || 0) + Number(gym.securityDeposit || 0) + base;
  }, [gym, isHourly, selectedPlan, selectedSlotObjs.length]);

  const toggleSlot = (slotId: string) => {
    setSelectedSlotIds((prev) =>
      prev.includes(slotId) ? prev.filter((x) => x !== slotId) : [...prev, slotId]
    );
  };

  const handleJoinSubmit = async () => {
    if (!gym || isGuest) {
      Alert.alert('Sign In Required', 'Please sign in to book or join this facility.');
      return;
    }
    if (isHourly && selectedSlotObjs.length === 0) {
      Alert.alert('Select Time Slot', 'Please pick at least one available hourly slot.');
      return;
    }
    if (paymentMethod !== 'Cash' && !txRef.trim()) {
      Alert.alert('Transaction Reference', 'Enter the JazzCash/Easypaisa/Bank TID reference.');
      return;
    }
    setSubmittingJoin(true);
    try {
      const slotLabel =
        selectedSlotObjs.length === 1
          ? selectedSlotObjs[0].label
          : selectedSlotObjs.length > 1
          ? `${selectedSlotObjs[0].label} to ${selectedSlotObjs[selectedSlotObjs.length - 1].label} (${selectedSlotObjs.length} hours)`
          : '';
      const res = await apiPost<{ trackingCode?: string; status?: string }>('/payments', {
        paymentId: `GYM-${Date.now()}`,
        gymId: gym._id,
        gymName: gym.name,
        paymentType: 'GymMembership',
        paymentMethod,
        amount: Math.max(1, totalAmount),
        transactionRef: txRef.trim(),
        membershipType: isHourly ? 'Hourly' : selectedPlan,
        bookingDate: isHourly ? bookingDate : undefined,
        joiningDate: !isHourly ? bookingDate : undefined,
        hoursCount: isHourly ? Math.max(1, selectedSlotObjs.length) : 1,
        timeSlot: slotLabel,
        timeSlotId: selectedSlotObjs[0]?._id || selectedSlotObjs[0]?.id || null,
        customerEmail: user?.email || '',
        customerPhone: phone.trim(),
        couponCode: couponCode.trim() || undefined,
      });
      setJoinOpen(false);
      setTxRef('');
      setSelectedSlotIds([]);
      Alert.alert(
        'Booking Submitted',
        `Your payment request is ${res.status || 'PendingApproval'}.${
          res.trackingCode ? `\nTracking Code: ${res.trackingCode}` : ''
        }`
      );
      loadGym();
    } catch (err) {
      Alert.alert('Booking Failed', err instanceof Error ? err.message : 'Unable to submit booking');
    } finally {
      setSubmittingJoin(false);
    }
  };

  const handleTourSubmit = async () => {
    if (!gym || isGuest) {
      Alert.alert('Sign In Required', 'Please sign in to request a tour.');
      return;
    }
    setSubmittingTour(true);
    try {
      await apiPost(`/gyms/${gym._id}/tour-request`, {
        tourDate: tourDate.trim(),
        timeSlot: tourSlot.trim(),
        userPhone: tourPhone.trim(),
        notes: tourNote.trim() || 'Interested in touring the facility.',
      });
      setTourOpen(false);
      setTourNote('');
      Alert.alert('Tour Requested', `Your visit request for ${gym.name} has been sent.`);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not request tour');
    } finally {
      setSubmittingTour(false);
    }
  };

  const handleSubmitReview = async () => {
    if (!gym || isGuest || !reviewComment.trim()) return;
    setSubmittingReview(true);
    try {
      await apiPost(`/gyms/${gym._id}/reviews`, {
        rating,
        comment: reviewComment.trim(),
      });
      setReviewComment('');
      Alert.alert('Review Posted', 'Thanks for reviewing this facility.');
      loadGym();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not post review');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) return <LoadingView message="Loading facility details..." />;

  if (!gym) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background, padding: 16 }]}>
        <EmptyState
          icon={<Building2 size={24} color={colors.textSecondary} />}
          title="Facility Not Found"
          message="This gym listing may have been removed."
        />
      </View>
    );
  }

  const cover = getSafeImageUrl(gym.coverPhoto || gym.photoUrl || gym.photos?.[0]);

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <Stack.Screen options={{ title: gym.name }} />
      <Image source={{ uri: cover }} style={styles.hero} contentFit="cover" />

      <SurfaceCard>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: colors.text }]}>{gym.name}</Text>
          {gym.averageRating ? (
            <View style={[styles.ratingPill, { backgroundColor: colors.warningSoft }]}>
              <Star size={13} color={colors.warning} fill={colors.warning} />
              <Text style={{ color: colors.warning, fontWeight: '800', fontSize: 12 }}>
                {Number(gym.averageRating).toFixed(1)}
              </Text>
            </View>
          ) : null}
        </View>
        <View style={styles.badgeRow}>
          {gym.gymType ? <StatusBadge label={gym.gymType} tone="primary" /> : null}
          {isHourly ? <StatusBadge label="Hourly Slot Booking" tone="cyan" /> : null}
          {gym.trainerPolicy?.guidanceTrainer ? (
            <StatusBadge label="Guidance Trainer" tone="success" />
          ) : null}
        </View>
        <View style={styles.infoLine}>
          <MapPin size={14} color={colors.textSecondary} />
          <Text style={[styles.infoText, { color: colors.textSecondary }]}>
            {[gym.address || gym.location, gym.city].filter(Boolean).join(', ') || 'Location listed at desk'}
          </Text>
        </View>
        {gym.openingHours ? (
          <View style={styles.infoLine}>
            <Clock size={14} color={colors.textSecondary} />
            <Text style={[styles.infoText, { color: colors.textSecondary }]}>{gym.openingHours}</Text>
          </View>
        ) : null}
        {gym.contactPhone ? (
          <View style={styles.infoLine}>
            <Phone size={14} color={colors.textSecondary} />
            <Text style={[styles.infoText, { color: colors.textSecondary }]}>{gym.contactPhone}</Text>
          </View>
        ) : null}
        {gym.description ? (
          <Text style={[styles.desc, { color: colors.text }]}>{gym.description}</Text>
        ) : null}

        <View style={styles.ctaRow}>
          <AppButton
            label={isHourly ? 'Book Slot' : 'Join Gym'}
            onPress={() => setJoinOpen(true)}
            style={{ flex: 1 }}
          />
          <AppButton
            label="Request Tour"
            variant="outline"
            icon={<Calendar size={15} color={colors.text} />}
            onPress={() => setTourOpen(true)}
            style={{ flex: 1 }}
          />
        </View>
      </SurfaceCard>

      {/* Pricing Card */}
      <SurfaceCard>
        <Text style={[styles.secHeading, { color: colors.text }]}>Pricing &amp; Access</Text>
        {isHourly ? (
          <Text style={[styles.priceBig, { color: colors.success }]}>
            {formatCurrency(gym.hourlyRate)} / hour
          </Text>
        ) : (
          <View style={{ gap: 6 }}>
            <View style={styles.kvRow}>
              <Text style={{ color: colors.textSecondary }}>Monthly Fee</Text>
              <Text style={{ color: colors.text, fontWeight: '800' }}>{formatCurrency(gym.monthlyFee)}</Text>
            </View>
            {gym.offersYearlyPlan ? (
              <View style={styles.kvRow}>
                <Text style={{ color: colors.textSecondary }}>Yearly Plan</Text>
                <Text style={{ color: colors.success, fontWeight: '800' }}>
                  {formatCurrency(gym.yearlyFee || (gym.monthlyFee || 0) * 12)}
                </Text>
              </View>
            ) : null}
            {gym.admissionFee ? (
              <View style={styles.kvRow}>
                <Text style={{ color: colors.textSecondary }}>Admission Fee</Text>
                <Text style={{ color: colors.text, fontWeight: '700' }}>{formatCurrency(gym.admissionFee)}</Text>
              </View>
            ) : null}
            {gym.securityDeposit ? (
              <View style={styles.kvRow}>
                <Text style={{ color: colors.textSecondary }}>Security Deposit</Text>
                <Text style={{ color: colors.text, fontWeight: '700' }}>{formatCurrency(gym.securityDeposit)}</Text>
              </View>
            ) : null}
          </View>
        )}
      </SurfaceCard>

      {/* Live Slots Availability */}
      {slots.length > 0 ? (
        <SurfaceCard>
          <Text style={[styles.secHeading, { color: colors.text }]}>
            Time Slots ({availableSlots.length} open)
          </Text>
          <View style={styles.chipWrap}>
            {slots.map((s, idx) => {
              const sid = String(s._id || s.id || idx);
              const locked = Boolean(s.isLocked || s.isFull);
              const selected = selectedSlotIds.includes(sid);
              return (
                <Pressable
                  key={sid}
                  disabled={locked}
                  onPress={() => toggleSlot(sid)}
                  style={[
                    styles.slotChip,
                    {
                      backgroundColor: locked
                        ? colors.cardLight
                        : selected
                        ? colors.primary
                        : colors.inputBg,
                      borderColor: selected ? colors.primary : colors.border,
                      opacity: locked ? 0.5 : 1,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: selected ? '#fff' : locked ? colors.textMuted : colors.text,
                    }}
                  >
                    {s.label} {locked ? '(Locked)' : s.availableSpots ? `(${s.availableSpots})` : ''}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </SurfaceCard>
      ) : null}

      {/* Facilities */}
      {Array.isArray(gym.facilities) && gym.facilities.length > 0 ? (
        <SurfaceCard>
          <Text style={[styles.secHeading, { color: colors.text }]}>Facilities</Text>
          <View style={styles.chipWrap}>
            {gym.facilities.map((f, i) => (
              <View
                key={`${f}-${i}`}
                style={[styles.facChip, { backgroundColor: colors.inputBg, borderColor: colors.border }]}
              >
                <CheckCircle2 size={13} color={colors.success} />
                <Text style={{ color: colors.text, fontSize: 12.5, fontWeight: '600' }}>{f}</Text>
              </View>
            ))}
          </View>
        </SurfaceCard>
      ) : null}

      {/* Reviews */}
      <SurfaceCard>
        <Text style={[styles.secHeading, { color: colors.text }]}>
          Member Reviews ({gym.reviews?.length || 0})
        </Text>
        {gym.canReview && !isGuest ? (
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable key={n} onPress={() => setRating(n)} hitSlop={6}>
                  <Star
                    size={22}
                    color={colors.warning}
                    fill={n <= rating ? colors.warning : 'transparent'}
                  />
                </Pressable>
              ))}
            </View>
            <FormField
              inputProps={{
                value: reviewComment,
                onChangeText: setReviewComment,
                placeholder: 'Share your experience at this facility...',
                multiline: true,
              }}
            />
            <AppButton label="Post Review" size="sm" onPress={handleSubmitReview} loading={submittingReview} />
          </View>
        ) : null}
        {(gym.reviews || []).length === 0 ? (
          <Text style={{ color: colors.textSecondary, fontSize: 13 }}>No reviews yet.</Text>
        ) : (
          (gym.reviews || []).map((r, i) => (
            <View key={r._id || `rev-${i}`} style={[styles.reviewBox, { borderTopColor: colors.border }]}>
              <View style={styles.kvRow}>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                  {r.userName || 'Member'}
                </Text>
                <Text style={{ color: colors.warning, fontWeight: '700', fontSize: 12 }}>
                  {'★'.repeat(Math.round(r.rating || 5))}
                </Text>
              </View>
              {r.comment ? <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{r.comment}</Text> : null}
              {r.createdAt ? (
                <Text style={{ color: colors.textMuted, fontSize: 11 }}>{formatShortDate(r.createdAt)}</Text>
              ) : null}
            </View>
          ))
        )}
      </SurfaceCard>

      {/* Join / Booking Modal */}
      <ModalSheet
        visible={joinOpen}
        title={isHourly ? 'Book Hourly Slot' : 'Join Membership'}
        subtitle={gym.name}
        onClose={() => setJoinOpen(false)}
        footer={
          <AppButton
            label={`Submit Payment • ${formatCurrency(totalAmount)}`}
            onPress={handleJoinSubmit}
            loading={submittingJoin}
          />
        }
      >
        {!isHourly && gym.offersYearlyPlan ? (
          <View style={styles.chipWrap}>
            <FilterChip label="Monthly" active={selectedPlan === 'Monthly'} onPress={() => setSelectedPlan('Monthly')} />
            <FilterChip label="Yearly" active={selectedPlan === 'Yearly'} onPress={() => setSelectedPlan('Yearly')} />
          </View>
        ) : null}

        <FormField
          label={isHourly ? 'Booking Date (YYYY-MM-DD)' : 'Preferred Start Date'}
          inputProps={{ value: bookingDate, onChangeText: setBookingDate }}
        />

        {isHourly && availableSlots.length > 0 ? (
          <View style={{ gap: 6 }}>
            <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '700' }}>
              Select Available Slots ({selectedSlotObjs.length} chosen)
            </Text>
            <View style={styles.chipWrap}>
              {availableSlots.map((s, idx) => {
                const sid = String(s._id || s.id || idx);
                return (
                  <FilterChip
                    key={sid}
                    label={s.label}
                    active={selectedSlotIds.includes(sid)}
                    onPress={() => toggleSlot(sid)}
                  />
                );
              })}
            </View>
          </View>
        ) : null}

        <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '700' }}>
          Payment Method (Paid directly to facility)
        </Text>
        <View style={styles.chipWrap}>
          {PAYMENT_METHODS.map((m) => (
            <FilterChip key={m} label={m} active={paymentMethod === m} onPress={() => setPaymentMethod(m)} />
          ))}
        </View>

        {paymentMethod !== 'Cash' ? (
          <FormField
            label="Transaction Reference / TID"
            inputProps={{ value: txRef, onChangeText: setTxRef, placeholder: 'Enter payment TID' }}
          />
        ) : null}
        <FormField
          label="Phone Number"
          inputProps={{ value: phone, onChangeText: setPhone, placeholder: '03XX-XXXXXXX', keyboardType: 'phone-pad' }}
        />
        <FormField
          label="Coupon Code (optional)"
          inputProps={{ value: couponCode, onChangeText: setCouponCode, autoCapitalize: 'characters', placeholder: 'SAVE10' }}
        />
        <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>
          Booking as {userName}. Stripe card checkout is reserved for the GymSync Store.
        </Text>
      </ModalSheet>

      {/* Tour Request Modal */}
      <ModalSheet
        visible={tourOpen}
        title="Request Facility Tour"
        subtitle={gym.name}
        onClose={() => setTourOpen(false)}
        footer={<AppButton label="Send Tour Request" onPress={handleTourSubmit} loading={submittingTour} />}
      >
        <FormField label="Preferred Date (YYYY-MM-DD)" inputProps={{ value: tourDate, onChangeText: setTourDate }} />
        <FormField label="Preferred Time" inputProps={{ value: tourSlot, onChangeText: setTourSlot, placeholder: '10:00 AM' }} />
        <FormField label="Contact Phone" inputProps={{ value: tourPhone, onChangeText: setTourPhone, keyboardType: 'phone-pad', placeholder: '03XX-XXXXXXX' }} />
        <FormField label="Notes" inputProps={{ value: tourNote, onChangeText: setTourNote, multiline: true, placeholder: 'Any questions for the front desk?' }} />
      </ModalSheet>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 14, gap: 12, paddingBottom: 30 },
  hero: { width: '100%', height: 210, borderRadius: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: { fontSize: 21, fontWeight: '900', flex: 1 },
  ratingPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 99 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  infoLine: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  infoText: { fontSize: 13, flex: 1 },
  desc: { fontSize: 13.5, lineHeight: 20 },
  ctaRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  secHeading: { fontSize: 15.5, fontWeight: '800' },
  priceBig: { fontSize: 22, fontWeight: '900' },
  kvRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slotChip: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 10, borderWidth: 1 },
  facChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 99, borderWidth: 1 },
  reviewBox: { paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, gap: 3 },
});
