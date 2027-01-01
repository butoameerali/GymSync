import Gym from '../models/Gym.js';
import User from '../models/User.js';
import { GymTrainer } from '../models/PanelAccounts.js';
import GymPlan from '../models/GymPlan.js';
import Attendance from '../models/Attendance.js';
import Post from '../models/Post.js';
import TourRequest from '../models/TourRequest.js';
import Coupon from '../models/Coupon.js';
import Payment from '../models/Payment.js';
import { getFacilitySlotsAvailability } from '../utils/slotAvailability.js';

// Check whether a user is currently or was previously a member/subscriber of a gym
const hasUserBeenGymMember = async (user, gym) => {
  if (!user || !gym) return false;
  const userIdStr = String(user._id);
  const gymIdStr = String(gym._id);

  try {
    const payment = await Payment.findOne({
      gymId: gym._id,
      paymentType: 'GymMembership',
      status: 'Completed',
      $or: [
        { userId: user._id },
        ...(user.name ? [{ userName: user.name }] : [])
      ]
    }).select('_id').lean();
    if (payment) return true;
  } catch {}

  try {
    const plan = await GymPlan.findOne({
      gymId: gymIdStr,
      $or: [
        { memberId: userIdStr },
        ...(user.name ? [{ memberName: user.name }] : [])
      ]
    }).select('_id').lean();
    if (plan) return true;
  } catch {}

  try {
    const attendance = await Attendance.findOne({
      gymId: gym._id,
      $or: [
        { userId: user._id },
        ...(user.name ? [{ memberName: user.name }] : [])
      ]
    }).select('_id').lean();
    if (attendance) return true;
  } catch {}

  return false;
};

// @desc    Get gym details for a specific user's gym (owner or member)
// @route   GET /api/gyms/my-gym/:userId
// @access  Private
export const getMyGym = async (req, res) => {
  try {
    const { userId } = req.params;
    const caller = req.user;

    if (!caller) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const isSelf = userId && (String(caller._id) === String(userId) || caller.name === userId);
    const isAdmin = ['Admin', 'SuperAdmin'].includes(caller.role);

    if (!isSelf && !isAdmin) {
      return res.status(403).json({ message: 'Not authorized to view gym facility details for this user' });
    }

    // Try to find by owner ObjectId, ownerEmail (if provided), or header fallback name
    let gym = null;

    if (userId) {
      gym = await Gym.findOne({ owner: userId });
    }

    if (!gym && req.user) {
      // match by ownerName or ownerEmail if token/header provided
      const ownerName = req.user.name;
      const ownerEmail = req.user.email;
      gym = await Gym.findOne({ $or: [ { ownerName }, { ownerEmail } ] });
    }

    if (!gym) {
      // If no gym found, return explicit empty result so UI can show creation flow
      return res.status(404).json({ message: 'No gym found for this user' });
    }

    return res.json(gym);
  } catch (error) {
    console.error('getGymDetails error:', error);
    res.status(500).json({ message: 'Failed to fetch gym details' });
  }
};

// @desc    Get gym details by gym id
// @desc    Get gym details by gym id
// @route   GET /api/gyms/:id
// @access  Public
export const getGymById = async (req, res) => {
  try {
    const { id } = req.params;
    const gym = await Gym.findById(id);
    if (!gym) {
      return res.status(404).json({ message: 'Gym not found' });
    }

    const isPubliclyLive = gym.approvalStatus === 'Approved' && gym.isOnline === true && gym.subscriptionPaid === true;
    if (!isPubliclyLive) {
      const isOwner = req.user && ((gym.owner && String(gym.owner) === String(req.user._id)) || gym.ownerName === req.user.name);
      const isAdmin = req.user && ['Admin', 'SuperAdmin'].includes(req.user.role);
      if (!isOwner && !isAdmin) {
        return res.status(404).json({ message: 'Gym not found or not currently publicly listed' });
      }
    }

    // Query official trainers assigned to this gym - only expose safe public fields
    let trainers = [];
    try {
      const rawTrainers = await GymTrainer.find(
        {
          $or: [
            { assignedGymName: gym.name },
            { gymName: gym.name },
            { assignedBranch: gym._id }
          ]
        },
        { name: 1, profilePic: 1, bio: 1, fitnessGoal: 1 }
      ).lean();

      trainers = rawTrainers.map(t => ({
        _id: t._id,
        name: t.name,
        profilePic: t.profilePic || '',
        bio: t.bio || '',
        specialization: t.fitnessGoal || 'Gym Trainer'
      }));
    } catch (trainersErr) {
      console.error('Error fetching trainers for gym:', trainersErr);
    }

    // Query active non-expired public coupons belonging to this gym or owner
    let activeOffers = [];
    try {
      let gymIds = [gym._id];
      if (gym.owner) {
        const ownerGyms = await Gym.find({ owner: gym.owner }).select('_id');
        gymIds = Array.from(new Set([...gymIds, ...ownerGyms.map(g => g._id)]));
      }

      const now = new Date();
      const coupons = await Coupon.find({
        gymId: { $in: gymIds },
        isActive: true,
        approvalStatus: 'Approved',
        validUntil: { $gte: now },
        audience: { $ne: 'SingleUser' }
      }).sort({ discountValue: -1 }).lean();

      activeOffers = coupons
        .filter(c => !c.usageLimit || c.timesUsed < c.usageLimit)
        .map(c => ({
          code: c.code,
          discountType: c.discountType,
          discountValue: c.discountValue,
          title: c.discountType === 'Percentage' ? `${c.discountValue}% OFF` : `Rs. ${c.discountValue} OFF`,
          description: c.audience === 'NewMembersOnly' ? 'Exclusive discount for new members' : 'Limited-time special offer',
          audience: c.audience,
          validUntil: c.validUntil
        }));
    } catch (offerErr) {
      console.error('getGymById activeOffers error:', offerErr);
    }

    let activeMembersCount = 0;
    try {
      const distinctMembers = await GymPlan.distinct('memberName', { gymId: gym._id.toString() });
      activeMembersCount = distinctMembers.length;
    } catch {}

    // Safe default logic for old gyms
    const hasExplicitTrainerPolicy = Boolean(
      gym.trainerPolicy?.guidanceTrainer ||
      gym.trainerPolicy?.personalTrainer ||
      gym.trainerPolicy?.personalTrainerMonthlyFee ||
      (gym.trainerPolicy?.notes && gym.trainerPolicy.notes.trim().length > 0)
    );
    const trainerPolicy = {
      guidanceTrainer: Boolean(
        gym.trainerPolicy?.guidanceTrainer || (!hasExplicitTrainerPolicy && gym.trainerIncluded)
      ),
      personalTrainer: Boolean(gym.trainerPolicy?.personalTrainer ?? false),
      personalTrainerMonthlyFee: Number(gym.trainerPolicy?.personalTrainerMonthlyFee) || 0,
      notes: gym.trainerPolicy?.notes || ''
    };

    const equipmentStatus = (gym.equipmentStatus || []).map(e => ({
      name: e.name,
      category: e.category || 'Other',
      status: e.status || 'Available',
      quantity: Number(e.quantity) || 1,
      notes: e.notes || ''
    }));

    const isOwnerViewer = Boolean(
      req.user && ((gym.owner && String(gym.owner) === String(req.user._id)) || gym.ownerName === req.user.name)
    );
    const canReview = Boolean(req.user && !isOwnerViewer && (await hasUserBeenGymMember(req.user, gym)));

    return res.json({
      _id: gym._id,
      id: gym._id,
      name: gym.name,
      branchName: gym.branchName || gym.name,
      gymType: gym.gymType || 'Fitness Facility',
      facilityType: gym.gymType || 'Fitness Facility',
      location: gym.location,
      address: gym.address || gym.location,
      city: gym.city || '',
      country: gym.country || 'Pakistan',
      coordinates: gym.coordinates || null,
      googleMapsUrl: gym.googleMapsUrl || '',
      approvalStatus: gym.approvalStatus || 'Draft',
      monthlyFee: Number(gym.monthlyFee) || 0,
      hourlyRate: Number(gym.hourlyRate) || 0,
      bookingMode: gym.bookingMode || 'OpenAccess',
      ownerPaymentAccounts: gym.ownerPaymentAccounts || null,
      admissionFee: Number(gym.admissionFee) || 0,
      securityDeposit: Number.isFinite(gym.securityDeposit) ? gym.securityDeposit : 0,
      securityDepositRefundable: gym.securityDepositRefundable ?? true,
      offersYearlyPlan: Boolean(gym.offersYearlyPlan || (Number(gym.yearlyDiscountPercent) > 0)),
      yearlyDiscountPercent: Number.isFinite(gym.yearlyDiscountPercent) ? gym.yearlyDiscountPercent : 0,
      trainerPolicy,
      trainerIncluded: Boolean(gym.trainerIncluded || trainerPolicy.guidanceTrainer || trainerPolicy.personalTrainer),
      ...(req.user && (isOwnerViewer || ['Admin', 'SuperAdmin'].includes(req.user.role))
        ? { bankDetails: gym.bankDetails, ownerEmail: gym.ownerEmail }
        : {}),
      description: gym.description || '',
      facilities: gym.facilities || [],
      equipmentImages: gym.equipmentImages || [],
      equipmentStatus,
      equipmentList: gym.equipmentList || [],
      trainers: trainers || [],
      activeOffers: activeOffers || [],
      activeMembersCount: activeMembersCount || 0,
      photos: gym.photos || [],
      rating: gym.rating || 0,
      reviews: gym.reviews || [],
      canReview,
      timings: gym.timings || null,
      requireOwnerApproval: gym.requireOwnerApproval !== false,
      timeSlots: await getFacilitySlotsAvailability(gym),
      todayTrainingTip: typeof gym.todayTrainingTip === 'string' ? gym.todayTrainingTip : (gym.todayTrainingTip?.today || ''),
      ownerName: gym.ownerName,
      annualSubscriptionFee: gym.annualSubscriptionFee || 20,
      subscriptionPaid: gym.subscriptionPaid || false,
      subscriptionPaidAt: gym.subscriptionPaidAt || null,
      subscriptionExpiresAt: gym.subscriptionExpiresAt || null,
      isOnline: gym.isOnline || false,
      listingStatus: gym.listingStatus || (gym.approvalStatus === 'Approved' ? (gym.subscriptionPaid ? 'Online' : 'Pending Payment') : 'Offline')
    });
  } catch (error) {
    console.error('getGymById error:', error);
    res.status(500).json({ message: 'Failed to fetch gym details' });
  }
};

const haversineDistanceKm = (lat1, lng1, lat2, lng2) => {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
};

// @desc    List public gyms (approved and online) with live geo & price filters
// @route   GET /api/gyms
// @access  Public
export const getGymsList = async (req, res) => {
  try {
    const {
      search = '',
      lat,
      lng,
      maxDistanceKm,
      minPrice,
      maxPrice,
      hasTrainer,
      guidanceTrainer,
      personalTrainer,
      femaleFriendly,
      genderAccess = '',
      femaleTrainer,
      hasOffers,
      yearlyPlan,
      minRating,
      area = '',
      trainingType = '',
      facilityType = '',
      gymType = '',
      sort = ''
    } = req.query || {};

    const gyms = await Gym.find({
      approvalStatus: 'Approved',
      isOnline: true,
      subscriptionPaid: true
    }).sort({ createdAt: -1 });

    const now = new Date();
    const couponsByGym = new Map();
    try {
      const activeCoupons = await Coupon.find({
        isActive: true,
        approvalStatus: 'Approved',
        validUntil: { $gte: now },
        audience: { $ne: 'SingleUser' }
      }).lean();

      activeCoupons.forEach(c => {
        if (c.usageLimit > 0 && c.timesUsed >= c.usageLimit) return;
        const gId = String(c.gymId);
        if (!couponsByGym.has(gId)) couponsByGym.set(gId, []);
        couponsByGym.get(gId).push({
          code: c.code,
          discountType: c.discountType,
          discountValue: c.discountValue,
          title: c.discountType === 'Percentage' ? `${c.discountValue}% OFF` : `Rs. ${c.discountValue} OFF`,
          description: c.audience === 'NewMembersOnly' ? 'Exclusive discount for new members' : 'Limited-time special offer',
          audience: c.audience,
          validUntil: c.validUntil
        });
      });
    } catch (couponErr) {
      console.error('getGymsList coupons fetch error:', couponErr);
    }

    // Map to response for Explore page
    const payload = gyms.map(g => {
      const hasExplicitTrainerPolicy = Boolean(
        g.trainerPolicy?.guidanceTrainer ||
        g.trainerPolicy?.personalTrainer ||
        g.trainerPolicy?.personalTrainerMonthlyFee ||
        (g.trainerPolicy?.notes && g.trainerPolicy.notes.trim().length > 0)
      );
      const trainerPolicy = {
        guidanceTrainer: Boolean(
          g.trainerPolicy?.guidanceTrainer || (!hasExplicitTrainerPolicy && g.trainerIncluded)
        ),
        personalTrainer: Boolean(g.trainerPolicy?.personalTrainer ?? false),
        personalTrainerMonthlyFee: Number(g.trainerPolicy?.personalTrainerMonthlyFee) || 0,
        notes: g.trainerPolicy?.notes || ''
      };

      const equipmentStatus = (g.equipmentStatus || []).map(e => ({
        name: e.name,
        category: e.category || 'Other',
        status: e.status || 'Available',
        quantity: Number(e.quantity) || 1,
        notes: e.notes || ''
      }));

      const activeOffers = couponsByGym.get(String(g._id)) || [];

      return {
        _id: g._id,
        id: g._id,
        name: g.name,
        branchName: g.branchName || g.name,
        gymType: g.gymType || 'Fitness Facility',
        facilityType: g.gymType || 'Fitness Facility',
        location: g.location,
        address: g.address || g.location,
        city: g.city || '',
        country: g.country || 'Pakistan',
        coordinates: g.coordinates || null,
        googleMapsUrl: g.googleMapsUrl || '',
        approvalStatus: g.approvalStatus || 'Approved',
        monthlyFee: Number(g.monthlyFee) || 0,
        hourlyRate: Number(g.hourlyRate) || 0,
        bookingMode: g.bookingMode || 'OpenAccess',
        ownerPaymentAccounts: g.ownerPaymentAccounts || null,
        admissionFee: Number(g.admissionFee) || 0,
        securityDeposit: Number.isFinite(g.securityDeposit) ? g.securityDeposit : 0,
        securityDepositRefundable: g.securityDepositRefundable ?? true,
        offersYearlyPlan: Boolean(g.offersYearlyPlan || (Number(g.yearlyDiscountPercent) > 0)),
        yearlyDiscountPercent: Number.isFinite(g.yearlyDiscountPercent) ? g.yearlyDiscountPercent : 0,
        trainerPolicy,
        trainerIncluded: Boolean(g.trainerIncluded || trainerPolicy.guidanceTrainer || trainerPolicy.personalTrainer),
        annualSubscriptionFee: g.annualSubscriptionFee || 20,
        subscriptionPaid: g.subscriptionPaid || false,
        isOnline: g.isOnline || false,
        listingStatus: g.listingStatus || 'Online',
        description: g.description || '',
        facilities: g.facilities || [],
        equipmentImages: g.equipmentImages || [],
        equipmentStatus,
        equipmentList: g.equipmentList || [],
        activeOffers,
        rating: g.rating || 0,
        reviews: g.reviews || [],
        timings: g.timings || null,
        image: (g.equipmentImages && g.equipmentImages.length > 0) ? g.equipmentImages[0] : null,
        todayTrainingTip: typeof g.todayTrainingTip === 'string' ? g.todayTrainingTip : (g.todayTrainingTip?.today || ''),
        ownerName: g.ownerName,
        femaleFriendly: Boolean(g.femaleFriendly),
        femaleTrainerAvailable: Boolean(g.femaleTrainerAvailable),
        ladiesHours: g.ladiesHours || ''
      };
    });

    const userLat = Number(lat);
    const userLng = Number(lng);
    const hasLiveLocation = Number.isFinite(userLat) && Number.isFinite(userLng) && lat !== '' && lng !== '';

    let results = payload.map(g => {
      const gLat = Number(g.coordinates?.lat ?? g.latitude);
      const gLng = Number(g.coordinates?.lng ?? g.longitude);
      const hasCoords = Number.isFinite(gLat) && Number.isFinite(gLng);
      const distanceKm = (hasLiveLocation && hasCoords)
        ? haversineDistanceKm(userLat, userLng, gLat, gLng)
        : null;
      return {
        ...g,
        ...(distanceKm !== null ? { distanceKm, distance: distanceKm } : {})
      };
    });

    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase();
      results = results.filter(g =>
        (g.name || '').toLowerCase().includes(q) ||
        (g.branchName || '').toLowerCase().includes(q) ||
        (g.gymType || '').toLowerCase().includes(q) ||
        (g.location || '').toLowerCase().includes(q) ||
        (g.city || '').toLowerCase().includes(q) ||
        (g.address || '').toLowerCase().includes(q) ||
        (g.facilities || []).some(f => String(f).toLowerCase().includes(q))
      );
    }

    const minP = Number(minPrice);
    if (Number.isFinite(minP) && minPrice !== '' && minPrice !== undefined) {
      results = results.filter(g => g.monthlyFee >= minP);
    }

    const maxP = Number(maxPrice);
    if (Number.isFinite(maxP) && maxPrice !== '' && maxPrice !== undefined) {
      results = results.filter(g => g.monthlyFee <= maxP);
    }

    if (String(hasTrainer).toLowerCase() === 'true') {
      results = results.filter(g => g.trainerIncluded);
    }

    if (String(guidanceTrainer).toLowerCase() === 'true') {
      results = results.filter(g => g.trainerPolicy?.guidanceTrainer);
    }

    if (String(personalTrainer).toLowerCase() === 'true') {
      results = results.filter(g => g.trainerPolicy?.personalTrainer);
    }

    if (String(hasOffers).toLowerCase() === 'true') {
      results = results.filter(g => Array.isArray(g.activeOffers) && g.activeOffers.length > 0);
    }

    if (String(yearlyPlan).toLowerCase() === 'true') {
      results = results.filter(g => g.offersYearlyPlan);
    }

    const minRat = Number(minRating);
    if (Number.isFinite(minRat) && minRat > 0) {
      results = results.filter(g => Number(g.rating || 0) >= minRat);
    }

    if (String(femaleFriendly).toLowerCase() === 'true' || String(genderAccess).toLowerCase() === 'women') {
      results = results.filter(g =>
        g.femaleFriendly ||
        g.femaleTrainerAvailable ||
        Boolean(g.ladiesHours) ||
        /ladies|women|female/i.test(`${g.name} ${g.description} ${(g.facilities || []).join(' ')}`)
      );
    } else if (String(genderAccess).toLowerCase() === 'coed') {
      results = results.filter(g =>
        !/ladies\s*only|women\s*only|female\s*only/i.test(`${g.name} ${g.description}`)
      );
    }

    if (String(femaleTrainer).toLowerCase() === 'true') {
      results = results.filter(g => g.femaleTrainerAvailable);
    }

    if (area && String(area).trim()) {
      const areaQ = String(area).trim().toLowerCase();
      results = results.filter(g =>
        (g.location || '').toLowerCase().includes(areaQ) ||
        (g.address || '').toLowerCase().includes(areaQ) ||
        (g.city || '').toLowerCase().includes(areaQ) ||
        (g.branchName || '').toLowerCase().includes(areaQ)
      );
    }

    const requestedFacilityType = String(facilityType || gymType || '').trim().toLowerCase();
    if (requestedFacilityType) {
      results = results.filter(g =>
        (g.gymType || '').toLowerCase().includes(requestedFacilityType) ||
        (g.facilityType || '').toLowerCase().includes(requestedFacilityType)
      );
    }

    if (trainingType && String(trainingType).trim()) {
      const ttQ = String(trainingType).trim().toLowerCase();
      results = results.filter(g =>
        (g.facilities || []).some(f => String(f).toLowerCase().includes(ttQ)) ||
        (g.equipmentStatus || []).some(e =>
          String(e.category || '').toLowerCase().includes(ttQ) ||
          String(e.name || '').toLowerCase().includes(ttQ)
        ) ||
        (g.description || '').toLowerCase().includes(ttQ)
      );
    }

    const maxDist = Number(maxDistanceKm);
    if (hasLiveLocation && Number.isFinite(maxDist) && maxDist > 0) {
      results = results.filter(g => g.distanceKm !== undefined && g.distanceKm <= maxDist);
    }

    if (sort === 'cheapest' || sort === 'price_asc') {
      results.sort((a, b) => a.monthlyFee - b.monthlyFee || ((a.distanceKm ?? 99999) - (b.distanceKm ?? 99999)));
    } else if (sort === 'price_desc') {
      results.sort((a, b) => b.monthlyFee - a.monthlyFee);
    } else if (sort === 'nearest' && hasLiveLocation) {
      results.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999) || (a.monthlyFee - b.monthlyFee));
    } else if (sort === 'rating') {
      results.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    }

    return res.json(results);
  } catch (error) {
    console.error('getGymsList error:', error);
    res.status(500).json({ message: 'Failed to list gyms' });
  }
};

// @desc    Get dynamic gym data for User Dashboard (Your Gym page)
// @route   GET /api/gyms/my-gym-data/:userName
// @access  Private
export const getMyGymData = async (req, res) => {
  try {
    const { userName } = req.params;
    const user = req.user?._id
      ? await User.findById(req.user._id)
      : await User.findOne({ name: userName });
    
    if (!user || !user.subscribedGymName) {
      return res.status(404).json({ message: 'No active gym membership was found for this account.' });
    }

    const gym = await Gym.findOne({ name: user.subscribedGymName });
    if (!gym) {
      return res.status(404).json({ message: 'Gym not found' });
    }

    // Fetch plans assigned to this user (matching ObjectId or memberName)
    const plans = await GymPlan.find({
      gymId: gym._id.toString(),
      $or: [{ memberId: user._id.toString() }, { memberName: user.name }]
    });
    
    // Fetch user's attendance log
    const attendanceLogs = await Attendance.find({
      gymId: gym._id.toString(),
      $or: [{ memberId: user._id.toString() }, { memberName: user.name }]
    }).sort({ checkInTime: -1 });

    // Fetch gym owner's posts
    // `author` is an ObjectId; gym.ownerName is a display name. Query the
    // dedicated name field to avoid an ObjectId cast error on Your Gym.
    const posts = await Post.find({ authorName: gym.ownerName }).sort({ createdAt: -1 }).limit(5);

    return res.json({
      gym,
      membership: {
        type: user.gymMembershipType,
        joiningDate: user.gymJoiningDate,
        expiresAt: user.gymMembershipExpiresAt,
        autoRenew: user.gymAutoRenew
      },
      plans,
      attendanceLogs,
      posts
    });
  } catch (error) {
    console.error('getMyGymData error:', error);
    res.status(500).json({ message: 'Failed to fetch gym data' });
  }
};

export const completeGymPlanDay = async (req, res) => {
  try {
    const plan = await GymPlan.findOne({ _id: req.params.planId, memberId: req.user._id.toString() });
    if (!plan) return res.status(404).json({ message: 'Assigned plan not found' });
    const schedule = plan.schedule.id(req.params.scheduleId);
    if (!schedule) return res.status(404).json({ message: 'Scheduled day not found' });
    schedule.completedAt = schedule.completedAt ? null : new Date();
    await plan.save();
    res.json({ completedAt: schedule.completedAt });
  } catch (error) {
    console.error('completeGymPlanDay error:', error);
    res.status(500).json({ message: 'Failed to complete plan day' });
  }
};

// @desc    Create a tour booking request for a facility
// @route   POST /api/gyms/:id/tour-request
// @access  Private
export const createTourRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { tourDate, timeSlot, userPhone, notes } = req.body;

    if (!tourDate || !timeSlot) {
      return res.status(400).json({ error: 'Tour date and time slot are required' });
    }

    const gym = await Gym.findById(id);
    if (!gym) {
      return res.status(404).json({ error: 'Gym facility not found' });
    }

    const tour = new TourRequest({
      gym: gym._id,
      gymName: gym.name,
      user: req.user._id,
      userName: req.user.name,
      userEmail: req.user.email,
      userPhone: userPhone || '',
      tourDate: new Date(tourDate),
      timeSlot,
      notes: notes || '',
      status: 'Pending'
    });

    await tour.save();

    res.status(201).json({ success: true, tour });
  } catch (error) {
    console.error('createTourRequest error:', error);
    res.status(500).json({ error: 'Failed to create tour booking request' });
  }
};

// @desc    Get current user's tour requests
// @route   GET /api/gyms/my-tour-requests
// @access  Private
export const getUserTourRequests = async (req, res) => {
  try {
    const tours = await TourRequest.find({ user: req.user._id }).sort({ tourDate: 1, createdAt: -1 });
    res.json(tours || []);
  } catch (error) {
    console.error('getUserTourRequests error:', error);
    res.status(500).json({ error: 'Failed to fetch tour requests' });
  }
};

// @desc    Get real-time time slot availability & capacity for a facility
// @route   GET /api/gyms/:id/slots
// @access  Public
export const getFacilitySlots = async (req, res) => {
  try {
    const gym = await Gym.findById(req.params.id).select('name timeSlots requireOwnerApproval timings');
    if (!gym) {
      return res.status(404).json({ message: 'Facility not found' });
    }
    const slots = await getFacilitySlotsAvailability(gym);
    return res.json({
      facilityId: gym._id,
      facilityName: gym.name,
      requireOwnerApproval: gym.requireOwnerApproval !== false,
      timings: gym.timings || null,
      slots
    });
  } catch (error) {
    console.error('getFacilitySlots error:', error);
    return res.status(500).json({ message: 'Failed to load facility time slots' });
  }
};

// @desc    Submit a member review for a gym
// @route   POST /api/gyms/:id/reviews
// @access  Private
export const addGymReview = async (req, res) => {
  try {
    const { rating, comment } = req.body;
    const numericRating = Math.min(5, Math.max(1, Number(rating) || 5));
    const trimmedComment = String(comment || '').trim();
    if (!trimmedComment) {
      return res.status(400).json({ message: 'Review comment is required' });
    }

    const gym = await Gym.findById(req.params.id);
    if (!gym) {
      return res.status(404).json({ message: 'Gym not found' });
    }

    const isOwner = Boolean(
      (gym.owner && String(gym.owner) === String(req.user._id)) || gym.ownerName === req.user.name
    );
    if (isOwner) {
      return res.status(403).json({ message: 'Gym owners cannot review their own facility.' });
    }

    const eligibleMember = await hasUserBeenGymMember(req.user, gym);
    if (!eligibleMember) {
      return res.status(403).json({
        message: 'Only current or past members of this gym can leave a review.'
      });
    }

    gym.reviews = gym.reviews || [];
    gym.reviews.unshift({
      user: req.user._id,
      userName: req.user.name || 'Member',
      rating: numericRating,
      comment: trimmedComment,
      createdAt: new Date()
    });

    const totalRating = gym.reviews.reduce((sum, r) => sum + (Number(r.rating) || 5), 0);
    gym.rating = Number((totalRating / gym.reviews.length).toFixed(1));
    await gym.save();

    res.status(201).json({ reviews: gym.reviews, rating: gym.rating });
  } catch (error) {
    console.error('addGymReview error:', error);
    res.status(500).json({ message: 'Failed to submit review' });
  }
};
