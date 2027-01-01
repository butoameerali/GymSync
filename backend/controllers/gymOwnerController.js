import mongoose from 'mongoose';
import Gym from '../models/Gym.js';
import Attendance from '../models/Attendance.js';
import GymPlan from '../models/GymPlan.js';
import User from '../models/User.js';
import { GymTrainer } from '../models/PanelAccounts.js';
import { findAccountById } from '../utils/accountResolver.js';
import TourRequest from '../models/TourRequest.js';
import Payment from '../models/Payment.js';
import PaymentConfig from '../models/PaymentConfig.js';
import { checkSlotAvailability } from '../utils/slotAvailability.js';
import Notification from '../models/Notification.js';
import { escapeRegex } from '../utils/validation.js';
import { isAdminRole } from '../utils/roleUtils.js';

const getDayBounds = (dateStr) => {
  const base = dateStr ? new Date(dateStr) : new Date();
  const validBase = Number.isNaN(base.getTime()) ? new Date() : base;
  const start = new Date(validBase);
  start.setHours(0, 0, 0, 0);
  const end = new Date(validBase);
  end.setHours(23, 59, 59, 999);
  return { start, end, dateKey: start.toISOString().slice(0, 10) };
};

const resolveAuthorizedGym = async ({ gymId = null, gymName = null, user }) => {
  if (!user) return { gym: null, authorized: false };
  if (isAdminRole(user.role)) {
    let g = null;
    if (gymId && mongoose.Types.ObjectId.isValid(gymId)) g = await Gym.findById(gymId);
    else if (gymName) g = await Gym.findOne({ name: new RegExp(`^${escapeRegex(String(gymName).trim())}$`, 'i') });
    return { gym: g, authorized: Boolean(g) };
  }

  const roleNorm = String(user.role || '').toLowerCase().replace(/[\s_]/g, '');
  let gym = null;
  if (gymId && mongoose.Types.ObjectId.isValid(gymId)) {
    gym = await Gym.findById(gymId);
  } else if (gymName && String(gymName).trim()) {
    gym = await Gym.findOne({ name: new RegExp(`^${escapeRegex(String(gymName).trim())}$`, 'i') });
  } else if (roleNorm === 'gymtrainer') {
    if (user.assignedBranch && mongoose.Types.ObjectId.isValid(user.assignedBranch)) {
      gym = await Gym.findById(user.assignedBranch);
    } else if (user.assignedGymName) {
      gym = await Gym.findOne({ name: user.assignedGymName });
    }
  } else {
    gym = await Gym.findOne({ $or: [{ owner: user._id }, { ownerName: user.name }] }).sort({ createdAt: 1 });
  }

  if (!gym) return { gym: null, authorized: false };

  if (roleNorm === 'gymtrainer') {
    const matchBranch = user.assignedBranch && String(user.assignedBranch) === String(gym._id);
    const matchName = user.assignedGymName && gym.name && user.assignedGymName.toLowerCase() === gym.name.toLowerCase();
    return { gym, authorized: Boolean(matchBranch || matchName) };
  }

  return { gym, authorized: isAuthorizedGymOwner(gym, user) };
};

// @desc    Get Gym Owner Dashboard data
// @route   GET /api/gym-owner/dashboard/:ownerName
// @access  Private / GymOwner, Admin
export const getGymOwnerDashboard = async (req, res) => {
  const { ownerName } = req.params;
  const { gymId, attendanceDate } = req.query;

  try {
    const isOwnerRole = req.user && (req.user.role === 'GymOwner' || req.user.role === 'gym_owner');
    const isAdmin = isAdminRole(req.user?.role);

    if (isOwnerRole && ownerName && ownerName !== req.user.name && !isAdmin) {
      return res.status(403).json({ message: 'Access denied: You cannot view another gym owner\'s dashboard' });
    }

    let gym = null;
    let todayAttendance = [];
    let trainers = [];
    let activeMembersCount = 0;

    if (isOwnerRole) {
      if (gymId && mongoose.Types.ObjectId.isValid(gymId)) {
        gym = await Gym.findOne({ _id: gymId, $or: [{ owner: req.user._id }, { ownerName: req.user.name }] });
      }
      if (!gym && req.user._id) {
        gym = await Gym.findOne({ $or: [{ owner: req.user._id }, { ownerName: req.user.name }] });
      }
    } else {
      if (gymId && mongoose.Types.ObjectId.isValid(gymId)) {
        gym = await Gym.findOne({ _id: gymId, ownerName });
      }
      if (!gym) {
        gym = await Gym.findOne({ ownerName });
      }
    }

    if (gym) {
      const { start, end } = getDayBounds(attendanceDate);
      const [attList, enrolledUsers, trainerList] = await Promise.all([
        Attendance.find({
          gymId: gym._id.toString(),
          checkInTime: { $gte: start, $lte: end }
        }).sort({ checkInTime: -1 }),
        User.countDocuments({
          $or: [{ subscribedGymName: gym.name }, { futureSubscribedGymName: gym.name }]
        }),
        GymTrainer.find({
          $or: [{ assignedBranch: gym._id }, { assignedGymName: gym.name }]
        }).select('-password -otpCode -resetToken')
      ]);

      todayAttendance = attList;
      trainers = trainerList;
      activeMembersCount = enrolledUsers;
      if (activeMembersCount === 0) {
        const distinctMembers = await GymPlan.distinct('memberName', { gymId: gym._id.toString() });
        activeMembersCount = distinctMembers.length;
      }
    }

    const monthlyRevenue = gym ? (activeMembersCount * (gym.monthlyFee || 0)) : 0;

    return res.json({
      gym,
      trainers,
      stats: {
        activeMembersCount,
        trainersCount: trainers.length,
        todayCheckIns: todayAttendance.length,
        monthlyRevenue,
        commission15PercentOwed: monthlyRevenue * 0.15,
        saasSubscriptionStatus: 'Active',
        warningDaysRemaining: 10
      },
      todayAttendance
    });
  } catch (error) {
    console.error('getGymOwnerDashboard error:', error);
    return res.status(500).json({
      message: 'Failed to load gym owner dashboard',
      gym: null,
      stats: { activeMembersCount: 0, trainersCount: 0, todayCheckIns: 0, monthlyRevenue: 0, commission15PercentOwed: 0 },
      todayAttendance: []
    });
  }
};

const isAuthorizedGymOwner = (gym, user) => {
  if (!gym || !user) return false;
  const isAdmin = ['Admin', 'SuperAdmin'].includes(user.role);
  if (isAdmin) return true;

  const isOwnerIdMatch = gym.owner && String(gym.owner) === String(user._id);
  const isOwnerNameMatch = gym.ownerName && gym.ownerName === user.name;

  return Boolean(isOwnerIdMatch || isOwnerNameMatch);
};

// @desc    Update Gym Profile Facility Information
// @route   PUT /api/gym-owner/gym/:id
// @access  Private / GymOwner
export const updateGymProfile = async (req, res) => {
  try {
    const { id } = req.params;
    const { 
      name, location, monthlyFee, admissionFee, bankDetails, description, 
      facilities, equipmentImages, equipmentList, timings, todayTrainingTip, dailyTip, 
      trainerIncluded,
      securityDeposit, securityDepositRefundable, offersYearlyPlan, yearlyDiscountPercent, trainerPolicy
    } = req.body;
    const tipPayload = todayTrainingTip || dailyTip;

    // Validate fees and policies
    if (typeof monthlyFee !== 'undefined') {
      const num = Number(monthlyFee);
      if (!Number.isFinite(num) || num < 0) {
        return res.status(400).json({ message: 'Monthly fee must be a valid non-negative number.' });
      }
    }
    if (typeof admissionFee !== 'undefined') {
      const num = Number(admissionFee);
      if (!Number.isFinite(num) || num < 0) {
        return res.status(400).json({ message: 'Admission fee must be a valid non-negative number.' });
      }
    }
    if (typeof securityDeposit !== 'undefined') {
      const num = Number(securityDeposit);
      if (!Number.isFinite(num) || num < 0) {
        return res.status(400).json({ message: 'Security deposit must be a valid non-negative number.' });
      }
    }
    if (typeof yearlyDiscountPercent !== 'undefined') {
      const num = Number(yearlyDiscountPercent);
      if (!Number.isFinite(num) || num < 0 || num > 50) {
        return res.status(400).json({ message: 'Yearly discount percent must be a number between 0 and 50.' });
      }
    }
    if (typeof trainerPolicy !== 'undefined') {
      if (typeof trainerPolicy !== 'object' || trainerPolicy === null) {
        return res.status(400).json({ message: 'Trainer policy must be an object.' });
      }
      if (typeof trainerPolicy.personalTrainerMonthlyFee !== 'undefined') {
        const num = Number(trainerPolicy.personalTrainerMonthlyFee);
        if (!Number.isFinite(num) || num < 0) {
          return res.status(400).json({ message: 'Personal trainer monthly fee must be a valid non-negative number.' });
        }
      }
      if (typeof trainerPolicy.notes !== 'undefined' && typeof trainerPolicy.notes === 'string' && trainerPolicy.notes.length > 300) {
        return res.status(400).json({ message: 'Trainer policy notes must be 300 characters or fewer.' });
      }
    }

    try {
      let gym = null;
      if (id && id !== 'gym_demo_id') {
        try {
          gym = await Gym.findById(id);
          if (gym && !isAuthorizedGymOwner(gym, req.user)) {
            return res.status(403).json({ message: 'Not authorized to modify this gym facility' });
          }
        } catch(err) { gym = null; }
      }

      if (!gym) {
        if (req.user) {
          const ownerName = req.user?.name || 'Gym Owner';
          gym = await Gym.findOne({ $or: [{ ownerName }, { owner: req.user._id }] });
        }
      }

      if (gym) {
        if (!isAuthorizedGymOwner(gym, req.user)) {
          return res.status(403).json({ message: 'Not authorized to modify this gym facility' });
        }

        // Lock facility identity & location if under verification or approved
        const isLockedStatus = ['Approved', 'Pending Review', 'Under Review', 'More Information Required'].includes(gym.approvalStatus);
        if (!isLockedStatus) {
          if (name) gym.name = name;
          if (location) {
            gym.location = location;
            gym.address = location;
          }
        }

        if (typeof monthlyFee !== 'undefined') gym.monthlyFee = Number(monthlyFee);
        if (typeof admissionFee !== 'undefined') gym.admissionFee = Number(admissionFee);
        if (typeof securityDeposit !== 'undefined') gym.securityDeposit = Number(securityDeposit);
        if (typeof securityDepositRefundable !== 'undefined') gym.securityDepositRefundable = Boolean(securityDepositRefundable);
        if (typeof offersYearlyPlan !== 'undefined') {
          gym.offersYearlyPlan = Boolean(offersYearlyPlan);
          if (!gym.offersYearlyPlan) {
            gym.yearlyDiscountPercent = 0;
          }
        }
        if (typeof yearlyDiscountPercent !== 'undefined' && gym.offersYearlyPlan !== false) {
          gym.yearlyDiscountPercent = Number(yearlyDiscountPercent);
        }
        
        if (typeof trainerPolicy !== 'undefined') {
          gym.trainerPolicy = {
            guidanceTrainer: Boolean(trainerPolicy.guidanceTrainer),
            personalTrainer: Boolean(trainerPolicy.personalTrainer),
            personalTrainerMonthlyFee: Number(trainerPolicy.personalTrainerMonthlyFee) || 0,
            notes: typeof trainerPolicy.notes === 'string' ? trainerPolicy.notes.slice(0, 300) : ''
          };
          gym.trainerIncluded = Boolean(gym.trainerPolicy.guidanceTrainer || gym.trainerPolicy.personalTrainer);
        } else if (trainerIncluded !== undefined) {
          gym.trainerIncluded = Boolean(trainerIncluded);
        }

        if (typeof bankDetails !== 'undefined') gym.bankDetails = bankDetails;
        if (typeof description !== 'undefined') gym.description = description;
        if (Array.isArray(facilities)) gym.facilities = facilities;
        if (Array.isArray(equipmentImages)) gym.equipmentImages = equipmentImages;
        if (Array.isArray(equipmentList)) gym.equipmentList = equipmentList;
        if (timings) gym.timings = timings;
        if (req.body.coordinates && Number.isFinite(Number(req.body.coordinates.lat)) && Number.isFinite(Number(req.body.coordinates.lng))) {
          gym.coordinates = {
            lat: Number(req.body.coordinates.lat),
            lng: Number(req.body.coordinates.lng)
          };
        }
        if (typeof req.body.femaleFriendly !== 'undefined') gym.femaleFriendly = Boolean(req.body.femaleFriendly);
        if (typeof req.body.femaleTrainerAvailable !== 'undefined') gym.femaleTrainerAvailable = Boolean(req.body.femaleTrainerAvailable);
        if (typeof req.body.ladiesHours === 'string') gym.ladiesHours = req.body.ladiesHours.trim().slice(0, 120);
        if (typeof tipPayload !== 'undefined') gym.todayTrainingTip = tipPayload;
        if (typeof req.body.contactPhone !== 'undefined') gym.contactPhone = req.body.contactPhone;
        if (typeof req.body.contactEmail !== 'undefined') gym.contactEmail = req.body.contactEmail;
        if (typeof req.body.logo !== 'undefined') gym.logo = req.body.logo;
        if (Array.isArray(req.body.photos)) gym.photos = req.body.photos;
        await gym.save();
        return res.json(gym);
      }

      // If still no gym found, create one for the owner
      const ownerName = req.user?.name || 'Gym Owner';
      const ownerEmail = req.user?.email || '';

      const effectiveTrainerPolicy = trainerPolicy ? {
        guidanceTrainer: Boolean(trainerPolicy.guidanceTrainer),
        personalTrainer: Boolean(trainerPolicy.personalTrainer),
        personalTrainerMonthlyFee: Number(trainerPolicy.personalTrainerMonthlyFee) || 0,
        notes: typeof trainerPolicy.notes === 'string' ? trainerPolicy.notes.slice(0, 300) : ''
      } : {
        guidanceTrainer: false,
        personalTrainer: false,
        personalTrainerMonthlyFee: 0,
        notes: ''
      };

      const newGym = await Gym.create({
        owner: req.user?._id || null,
        ownerName,
        ownerEmail,
        name: name || `${ownerName}'s Gym`,
        location: location || 'Unknown',
        monthlyFee: Number(monthlyFee) || 0,
        admissionFee: Number(admissionFee) || 0,
        securityDeposit: typeof securityDeposit !== 'undefined' ? Number(securityDeposit) : 0,
        securityDepositRefundable: typeof securityDepositRefundable !== 'undefined' ? Boolean(securityDepositRefundable) : true,
        offersYearlyPlan: Boolean(offersYearlyPlan),
        yearlyDiscountPercent: Boolean(offersYearlyPlan) && typeof yearlyDiscountPercent !== 'undefined' ? Number(yearlyDiscountPercent) : 0,
        trainerPolicy: effectiveTrainerPolicy,
        trainerIncluded: trainerPolicy
          ? Boolean(effectiveTrainerPolicy.guidanceTrainer || effectiveTrainerPolicy.personalTrainer)
          : (typeof trainerIncluded !== 'undefined' ? Boolean(trainerIncluded) : false),
        bankDetails: bankDetails || '',
        description: description || '',
        facilities: Array.isArray(facilities) ? facilities : [],
        equipmentImages: Array.isArray(equipmentImages) ? equipmentImages : [],
        approvalStatus: 'Pending',
        todayTrainingTip: tipPayload || { today: '' }
      });

      return res.status(201).json(newGym);
    } catch (e) {
      console.error('updateGymProfile error:', e.message);
    }

    res.json(gym || { _id: id, name, location, monthlyFee: Number(monthlyFee), facilities, equipmentImages });
  } catch (error) {
    console.error('updateGymProfile error:', error);
    res.status(500).json({ message: 'Failed to update gym profile' });
  }
};

// @desc    Update Gym Equipment Status
// @route   PUT /api/gym-owner/equipment
// @access  Private / GymOwner
export const updateEquipmentStatus = async (req, res) => {
  try {
    const { equipmentStatus, gymId } = req.body;
    let gym = null;
    if (gymId) {
      gym = await Gym.findById(gymId);
    }
    if (!gym) {
      gym = await Gym.findOne({ $or: [{ owner: req.user._id }, { ownerName: req.user.name }] });
    }
    if (!gym) {
      return res.status(404).json({ message: 'Gym facility not found' });
    }

    if (!isAuthorizedGymOwner(gym, req.user)) {
      return res.status(403).json({ message: 'Not authorized to modify this gym equipment' });
    }

    const validCategories = ['Cardio', 'Strength Machine', 'Free Weights', 'Functional', 'Other'];
    const cleaned = Array.isArray(equipmentStatus)
      ? equipmentStatus
          .filter(e => e && typeof e.name === 'string' && e.name.trim().length > 0)
          .map(e => ({
            name: e.name.trim(),
            category: validCategories.includes(e.category) ? e.category : 'Other',
            status: ['Available', 'Maintenance', 'Unavailable', 'Out of Order'].includes(e.status) ? e.status : 'Available',
            quantity: Math.max(1, parseInt(e.quantity, 10) || 1),
            notes: e.notes ? String(e.notes).trim() : ''
          }))
      : [];

    gym.equipmentStatus = cleaned;
    // Synchronize available equipment list for public display on Explore and Gym page
    gym.equipmentList = cleaned
      .filter(e => e.status !== 'Unavailable' && e.status !== 'Out of Order')
      .map(e => e.name);

    await gym.save();
    res.json({
      message: 'Equipment status updated successfully',
      equipmentStatus: gym.equipmentStatus,
      equipmentList: gym.equipmentList
    });
  } catch (error) {
    console.error('updateEquipmentStatus error:', error);
    res.status(500).json({ message: 'Failed to update equipment status' });
  }
};

// @desc    Delete Gym Profile Facility Information
// @route   DELETE /api/gym-owner/gym/:id
// @access  Private / GymOwner
export const deleteGymProfile = async (req, res) => {
  try {
    const { id } = req.params;
    let gym = null;

    if (id && id !== 'gym_demo_id') {
      gym = await Gym.findById(id);
    }

    if (!gym) {
      if (req.user && req.user._id) {
        gym = await Gym.findOne({ owner: req.user._id });
      }
      if (!gym && req.user && req.user.role !== 'GymOwner' && req.user.role !== 'gym_owner') {
        const ownerName = req.user?.name || 'Gym Owner';
        gym = await Gym.findOne({ ownerName });
      }
    }

    if (!gym) {
      return res.status(404).json({ message: 'Gym not found or already deleted' });
    }

    if (!isAuthorizedGymOwner(gym, req.user)) {
      return res.status(403).json({ message: 'Not authorized to delete this gym facility' });
    }

    await Gym.findByIdAndDelete(gym._id);
    return res.json({ message: 'Gym successfully deleted' });
  } catch (error) {
    console.error('deleteGymProfile error:', error.message);
    res.status(500).json({ message: 'Failed to delete gym profile' });
  }
};

// @desc    Get Daily Attendance Records (Members & Trainers)
// @route   GET /api/gym-owner/attendance?gymId=...&date=YYYY-MM-DD&attendeeType=All|Member|Trainer
// @access  Private / GymOwner, GymTrainer, Admin
export const getDailyAttendance = async (req, res) => {
  try {
    const { gymId, gymName, date, attendeeType = 'All' } = req.query || {};
    const { gym, authorized } = await resolveAuthorizedGym({ gymId, gymName, user: req.user });
    if (!gym) {
      return res.status(404).json({ message: 'Authorized gym facility not found' });
    }
    if (!authorized) {
      return res.status(403).json({ message: 'Not authorized to view attendance for this gym' });
    }

    const { start, end, dateKey } = getDayBounds(date);
    const filter = {
      gymId: gym._id.toString(),
      $or: [
        { checkInTime: { $gte: start, $lte: end } },
        { dateKey }
      ]
    };
    if (attendeeType === 'Member' || attendeeType === 'Trainer') {
      filter.attendeeType = attendeeType;
    }

    const records = await Attendance.find(filter).sort({ checkInTime: -1 });
    return res.json({
      gymId: gym._id,
      gymName: gym.name,
      date: dateKey,
      records,
      attendance: records
    });
  } catch (error) {
    console.error('getDailyAttendance error:', error);
    return res.status(500).json({ message: 'Failed to load daily attendance' });
  }
};

// @desc    Get Unified Trainer Workspace Context (Gym, Members, Trainers, Daily Attendance)
// @route   GET /api/gym-owner/trainer-workspace
// @access  Private / GymTrainer, GymOwner, Admin
export const getTrainerWorkspace = async (req, res) => {
  try {
    const { gymId, attendanceDate } = req.query || {};
    const { gym, authorized } = await resolveAuthorizedGym({ gymId, user: req.user });
    if (!gym) {
      return res.json({ gym: null, members: [], trainers: [], todayAttendance: [] });
    }
    if (!authorized) {
      return res.status(403).json({ message: 'Not authorized for this gym workspace' });
    }

    const { start, end, dateKey } = getDayBounds(attendanceDate);
    const [members, trainers, todayAttendance] = await Promise.all([
      User.find({
        $or: [{ subscribedGymName: gym.name }, { futureSubscribedGymName: gym.name }]
      }).select('_id name email profilePic gender subscribedGymName fitnessGoal gymMembershipType gymJoiningDate gymMembershipExpiresAt'),
      GymTrainer.find({
        $or: [{ assignedBranch: gym._id }, { assignedGymName: gym.name }]
      }).select('_id name email profilePic assignedGymName role'),
      Attendance.find({
        gymId: gym._id.toString(),
        $or: [{ checkInTime: { $gte: start, $lte: end } }, { dateKey }]
      }).sort({ checkInTime: -1 })
    ]);

    return res.json({
      gym,
      members,
      trainers,
      todayAttendance,
      date: dateKey
    });
  } catch (error) {
    console.error('getTrainerWorkspace error:', error);
    return res.status(500).json({ message: 'Failed to fetch trainer workspace' });
  }
};

// @desc    Express Member or Trainer Check-In
// @route   POST /api/gym-owner/attendance/check-in
// @access  Private / GymOwner, GymTrainer, Admin
export const checkInMember = async (req, res) => {
  try {
    const { gymId, gymName, memberId, memberName, attendeeType = 'Member', notes } = req.body;

    if (!memberName && !memberId) {
      return res.status(400).json({ message: 'Attendee name or ID is required for check-in' });
    }

    const { gym, authorized } = await resolveAuthorizedGym({ gymId, gymName, user: req.user });
    if (!gym) {
      return res.status(404).json({ message: 'Target gym facility not found' });
    }
    if (!authorized) {
      return res.status(403).json({ message: 'Not authorized to record attendance for this gym' });
    }

    let member = null;
    if (memberId && /^[a-f\d]{24}$/i.test(memberId)) {
      member = await User.findById(memberId).select('_id name role');
    }
    if (!member && memberName) {
      member = await User.findOne({ name: new RegExp(`^${escapeRegex(String(memberName).trim())}$`, 'i') }).select('_id name role');
    }

    const resolvedMemberId = member ? String(member._id) : (memberId || `att_${Date.now()}`);
    const resolvedMemberName = member ? member.name : String(memberName).trim();
    const resolvedType = attendeeType === 'Trainer' || member?.role === 'GymTrainer' ? 'Trainer' : 'Member';

    // Check active session strictly scoped to this gym
    const existingActive = await Attendance.findOne({
      gymId: gym._id.toString(),
      $or: [{ memberId: resolvedMemberId }, { memberName: resolvedMemberName }],
      status: 'CheckedIn'
    });

    if (existingActive) {
      return res.status(400).json({ message: `${resolvedMemberName} is already checked in at ${gym.name}` });
    }

    const now = new Date();
    const attendance = await Attendance.create({
      gymId: gym._id.toString(),
      memberId: resolvedMemberId,
      memberName: resolvedMemberName,
      attendeeType: resolvedType,
      dateKey: now.toISOString().slice(0, 10),
      checkInTime: now,
      status: 'CheckedIn',
      recordedBy: req.user?.name || '',
      recordedById: req.user?._id || null,
      notes: notes || ''
    });

    return res.status(201).json(attendance);
  } catch (error) {
    console.error('checkInMember error:', error);
    res.status(500).json({ message: 'Failed to check in attendee' });
  }
};

// @desc    Member or Trainer Check-Out
// @route   PUT /api/gym-owner/attendance/check-out/:id
// @access  Private / GymOwner, GymTrainer, Admin
export const checkOutMember = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid attendance record ID' });
    }

    const attendance = await Attendance.findById(id);
    if (!attendance) {
      return res.status(404).json({ message: 'Attendance record not found' });
    }

    const { gym, authorized } = await resolveAuthorizedGym({ gymId: attendance.gymId, user: req.user });
    if (!gym || !authorized) {
      return res.status(403).json({ message: 'Not authorized to check out attendance for this gym' });
    }

    attendance.checkOutTime = new Date();
    attendance.status = 'CheckedOut';
    await attendance.save();
    return res.json(attendance);
  } catch (error) {
    console.error('checkOutMember error:', error);
    res.status(500).json({ message: 'Failed to check out attendee' });
  }
};

// @desc    Create Custom Member Plan (Workout or Diet)
// @route   POST /api/gym-owner/plans
// @access  Private / GymOwner
export const uploadGymPhoto = async (req, res) => {
  try {
    const { id } = req.params;
    if (!req.file) {
      return res.status(400).json({ message: 'No photo was uploaded' });
    }

    const imageUrl = req.file.buffer
      ? `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`
      : `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;
    let gym = null;

    if (id && id !== 'gym_demo_id') {
      try {
        gym = await Gym.findById(id);
      } catch(err) { gym = null; }
    }
    if (!gym) {
      if (req.user && req.user._id) {
        gym = await Gym.findOne({ owner: req.user._id });
      }
      if (!gym && req.user && req.user.role !== 'GymOwner' && req.user.role !== 'gym_owner') {
        const ownerName = req.user?.name || 'Gym Owner';
        gym = await Gym.findOne({ ownerName });
      }
    }

    if (!gym) {
      return res.status(404).json({ message: 'Gym not found for photo upload' });
    }

    if (!isAuthorizedGymOwner(gym, req.user)) {
      return res.status(403).json({ message: 'Not authorized to upload photos to this gym' });
    }

    if (!Array.isArray(gym.equipmentImages)) {
      gym.equipmentImages = [];
    }
    gym.equipmentImages.unshift(imageUrl);
    await gym.save();

    return res.json({ message: 'Gym photo uploaded successfully', imageUrl, gym });
  } catch (error) {
    console.error('uploadGymPhoto error:', error.message);
    res.status(500).json({ message: 'Failed to upload gym photo' });
  }
};

export const createGymPlan = async (req, res) => {
  try {
    const { gymId, memberName, planType, title, description, schedule, nutritionMacros } = req.body;

    if (!memberName || !title) {
      return res.status(400).json({ message: 'Member name and plan title are required' });
    }

    try {
      const member = await User.findOne({ name: memberName }).select('_id subscribedGymName');
      if (!member) return res.status(404).json({ message: 'Member not found' });

      // The client may send a gym name; plans are always stored against the
      // gym's database id so they appear on the member's Your Gym page.
      let gym = null;
      if (gymId && /^[a-f\d]{24}$/i.test(gymId)) gym = await Gym.findById(gymId);
      if (!gym) gym = await Gym.findOne({ name: member.subscribedGymName || gymId });
      if (!gym) return res.status(404).json({ message: 'Gym not found for this member' });

      // Verify caller belongs to this gym before creating a member plan
      const { gym: authGym, authorized } = await resolveAuthorizedGym({ gymId: gym._id, user: req.user });
      if (!authGym || !authorized) {
        return res.status(403).json({ message: 'Not authorized to create plans for this gym facility' });
      }
      const memberGymName = (member.subscribedGymName || '').toLowerCase();
      if (memberGymName && authGym.name && memberGymName !== authGym.name.toLowerCase() && !isAdminRole(req.user?.role)) {
        return res.status(403).json({ message: 'Target member does not belong to your gym facility' });
      }

      const plan = await GymPlan.create({
        gymId: gym._id.toString(),
        memberId: member._id.toString(),
        memberName,
        assignedBy: req.user?.name || 'Gym Trainer',
        planType: planType || 'Workout',
        title,
        description: description || '',
        schedule: schedule || [],
        nutritionMacros: nutritionMacros || {}
      });
      return res.status(201).json(plan);
    } catch (error) {
      console.error('saveMemberPlan error:', error);
      return res.status(500).json({ message: 'Unable to save the member plan' });
    }
  } catch (error) {
    console.error('createGymPlan error:', error);
    res.status(500).json({ message: 'Failed to create gym plan' });
  }
};

export const createMemberPlan = createGymPlan;

// @desc    Get Gym Plans (Workouts & Diets)
// @route   GET /api/gym-owner/plans
// @access  Private / GymOwner, GymTrainer, Admin
export const getGymPlans = async (req, res) => {
  try {
    const { gymId, memberName, planType } = req.query;
    const isAdmin = isAdminRole(req.user?.role);
    const roleNorm = String(req.user?.role || '').toLowerCase().replace(/[\s_]/g, '');
    let query = {};
    if (gymId) query.gymId = gymId;
    if (memberName) query.memberName = memberName;
    if (planType) query.planType = planType;

    if (!isAdmin) {
      if (roleNorm === 'gymtrainer') {
        const trainerGym = req.user.assignedGymName || req.user.subscribedGymName;
        let resolvedGymId = req.user.assignedBranch ? String(req.user.assignedBranch) : trainerGym;
        if (!req.user.assignedBranch && trainerGym) {
          const gymDoc = await Gym.findOne({ name: trainerGym }).select('_id');
          if (gymDoc) resolvedGymId = gymDoc._id.toString();
        }
        if (gymId && resolvedGymId && String(gymId) !== String(resolvedGymId) && String(gymId) !== String(trainerGym)) {
          return res.status(403).json({ message: 'Not authorized to view plans for this gym facility' });
        }
        query.$or = [
          { assignedBy: req.user.name },
          ...(resolvedGymId ? [{ gymId: resolvedGymId }] : []),
          ...(trainerGym && trainerGym !== resolvedGymId ? [{ gymId: trainerGym }] : [])
        ];
      } else {
        // GymOwner: strictly scope to gyms owned by this caller
        const ownerGyms = await Gym.find({
          $or: [{ owner: req.user._id }, { ownerName: req.user.name }]
        }).select('_id name');
        const allowedGymIds = ownerGyms.map(g => String(g._id));
        const allowedGymNames = ownerGyms.map(g => g.name);
        if (gymId && !allowedGymIds.includes(String(gymId)) && !allowedGymNames.includes(String(gymId))) {
          return res.status(403).json({ message: 'Not authorized to view plans for this gym facility' });
        }
        if (!gymId) {
          query.gymId = { $in: [...allowedGymIds, ...allowedGymNames] };
        }
      }
    }

    const plans = await GymPlan.find(query).sort({ createdAt: -1 });
    res.json(plans);
  } catch (error) {
    console.error('getGymPlans error:', error);
    res.status(500).json({ message: 'Failed to fetch gym plans' });
  }
};

// @desc    Create Gym Trainer Account
// @route   POST /api/gym-owner/trainers
// @access  Private / GymOwner
export const createGymTrainer = async (req, res) => {
  try {
    const { name, email, password, gymName } = req.body;
    if (!name || !email || !password || !gymName) {
      return res.status(400).json({ message: 'Name, email, password, and gym name are required' });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters long' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await GymTrainer.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({ message: 'A Gym Trainer with this email already exists' });
    }

    const gym = await Gym.findOne({ name: gymName });
    if (!gym) {
      return res.status(404).json({ message: 'Gym facility not found' });
    }

    const isAdmin = ['SuperAdmin', 'Admin'].includes(req.user.role);
    const isOwner = (gym.owner && String(gym.owner) === String(req.user._id)) || (gym.ownerName === req.user.name);
    if (!isAdmin && !isOwner) {
      return res.status(403).json({ message: 'You are not authorized to provision trainers for this gym' });
    }

    if (!isAdmin && gym.approvalStatus !== 'Approved') {
      return res.status(403).json({ message: 'Trainers can only be provisioned for verified and approved gym facilities' });
    }

    const trainer = await GymTrainer.create({
      name,
      email: normalizedEmail,
      password,
      role: 'GymTrainer',
      assignedGymName: gym.name,
      assignedBranch: gym._id,
      organization: gym.organization,
      invitedBy: req.user._id,
      isEmailVerified: true
    });

    return res.status(201).json({
      _id: trainer._id,
      name: trainer.name,
      email: trainer.email,
      role: trainer.role,
      assignedGymName: trainer.assignedGymName
    });
  } catch (error) {
    console.error('createGymTrainer error:', error.message);
    res.status(500).json({ message: 'Failed to create gym trainer' });
  }
};

// @desc    Get Gym Trainers for a Gym
// @route   GET /api/gym-owner/trainers/:gymName
// @access  Private / GymOwner
export const getGymTrainers = async (req, res) => {
  try {
    const { gymName } = req.params;
    const { gym, authorized } = await resolveAuthorizedGym({ gymName, user: req.user });
    if (!gym) {
      return res.status(404).json({ message: 'Gym facility not found' });
    }
    if (!authorized) {
      return res.status(403).json({ message: 'Access denied: Not authorized to view trainers for this gym' });
    }
    const trainers = await GymTrainer.find({
      $or: [{ assignedBranch: gym._id }, { assignedGymName: gym.name }]
    }).select('-password -otpCode -resetToken');
    return res.json(trainers);
  } catch (error) {
    console.error('getGymTrainers error:', error.message);
    res.status(500).json({ message: 'Failed to fetch gym trainers' });
  }
};

// @desc    Get all tour requests for a gym facility
// @route   GET /api/gym-owner/tour-requests/:gymId
// @access  Private / GymOwner
export const getGymTourRequests = async (req, res) => {
  try {
    const { gymId } = req.params;
    const { gym, authorized } = await resolveAuthorizedGym({ gymId, user: req.user });
    if (!gym) {
      return res.status(404).json({ message: 'Gym facility not found' });
    }
    if (!authorized) {
      return res.status(403).json({ message: 'Access denied: Not authorized to view tour requests for this gym' });
    }
    const tours = await TourRequest.find({ gym: gym._id }).sort({ tourDate: 1, createdAt: -1 });
    return res.json(tours || []);
  } catch (error) {
    console.error('getGymTourRequests error:', error.message);
    res.status(500).json({ message: 'Failed to fetch tour requests' });
  }
};

// @desc    Update status of a tour request (Confirm/Decline)
// @route   PUT /api/gym-owner/tour-requests/:id/status
// @access  Private / GymOwner
export const updateTourRequestStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, ownerResponse } = req.body;

    const validStatuses = ['Pending', 'Confirmed', 'Declined', 'Completed'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    const tour = await TourRequest.findById(id);
    if (!tour) {
      return res.status(404).json({ message: 'Tour request not found' });
    }

    const { gym, authorized } = await resolveAuthorizedGym({ gymId: tour.gym, user: req.user });
    if (!gym || !authorized) {
      return res.status(403).json({ message: 'Access denied: Not authorized to update tour requests for this gym' });
    }

    tour.status = status;
    if (ownerResponse) tour.ownerResponse = ownerResponse;
    await tour.save();

    return res.json({ success: true, tour });
  } catch (error) {
    console.error('updateTourRequestStatus error:', error.message);
    res.status(500).json({ message: 'Failed to update tour request status' });
  }
};

// @desc    Gym Owner pays annual partner listing fee to activate verified gym
// @route   POST /api/gym-owner/gym/:id/pay-annual-fee
// @access  Private / GymOwner, Admin
export const payAnnualGymFee = async (req, res) => {
  try {
    const { id } = req.params;
    const { 
      paymentMethod = 'Card', 
      transactionRef = '',
      cardholderName = '',
      cardNumber = '',
      expiryDate = '',
      cvc = ''
    } = req.body;

    const gym = await Gym.findById(id);
    if (!gym) {
      return res.status(404).json({ message: 'Gym facility not found' });
    }

    const isOwner = (gym.owner && String(gym.owner) === String(req.user._id)) ||
                    gym.ownerName === req.user.name ||
                    (req.user.role && ['Admin', 'SuperAdmin'].includes(req.user.role));

    if (!isOwner) {
      return res.status(403).json({ message: 'Access denied: You do not own this facility' });
    }

    if (gym.approvalStatus !== 'Approved') {
      return res.status(400).json({ 
        message: 'Gym verification must be approved by administration before paying the annual partner fee.' 
      });
    }

    // Determine dynamic platform fee & duration from PaymentConfig (Admin controlled)
    let feeAmount = 20;
    let durationMonths = 12;
    try {
      const feeConfig = await PaymentConfig.findOne({ method: 'PlatformFee' });
      if (feeConfig) {
        if (Number.isFinite(feeConfig.amount) && feeConfig.amount >= 0) feeAmount = feeConfig.amount;
        if (Number.isFinite(feeConfig.durationMonths) && feeConfig.durationMonths >= 1) durationMonths = feeConfig.durationMonths;
      }
    } catch (e) {
      console.warn('Could not read PlatformFee config, using defaults:', e.message);
    }

    const now = new Date();
    const expiresAt = new Date(now);
    expiresAt.setMonth(expiresAt.getMonth() + durationMonths);

    const isCard = paymentMethod === 'Card' || paymentMethod === 'Stripe';

    if (isCard) {
      // Validate Stripe Card details
      if (!cardholderName || !cardholderName.trim()) {
        return res.status(400).json({ message: 'Cardholder Name is required for Card payment.' });
      }
      const cleanCard = (cardNumber || '').replace(/[\s-]/g, '');
      if (cleanCard.length < 15 || !/^\d+$/.test(cleanCard)) {
        return res.status(400).json({ message: 'Valid 16-digit card number is required.' });
      }
      if (!expiryDate || !/^\d{2}\s*\/\s*\d{2}$/.test(expiryDate.trim())) {
        return res.status(400).json({ message: 'Valid expiration date (MM/YY) is required.' });
      }
      if (!cvc || !/^\d{3,4}$/.test(cvc.trim())) {
        return res.status(400).json({ message: 'Valid 3 or 4-digit CVC security code is required.' });
      }

      // Production safety: disallow raw dummy card activation unless in non-production demo mode or explicit test bypass
      const allowDemoCard = process.env.NODE_ENV !== 'production' || process.env.ALLOW_TEST_PAYMENT_BYPASS === 'true';
      if (!allowDemoCard && (!transactionRef || !String(transactionRef).startsWith('pi_'))) {
        return res.status(400).json({
          message: 'A verified Stripe PaymentIntent reference (pi_...) is required in production. Please use a manual payment method if Stripe is unavailable.'
        });
      }

      // Card / Stripe: Instant activation
      gym.annualSubscriptionFee = feeAmount;
      gym.subscriptionPaid = true;
      gym.subscriptionPaidAt = now;
      gym.subscriptionExpiresAt = expiresAt;
      gym.subscriptionPaymentMethod = 'Card';
      gym.isOnline = true;
      gym.listingStatus = 'Online';
      await gym.save();

      const paymentId = `FEE-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const maskedCard = `•••• •••• •••• ${cleanCard.slice(-4)}`;

      await Payment.create({
        paymentId,
        userId: req.user._id,
        userName: req.user.name,
        customerEmail: req.user.email,
        cardholderName: cardholderName.trim(),
        gymId: gym._id,
        gymName: gym.name,
        paymentType: 'AnnualGymListingFee',
        paymentMethod: 'Card',
        amount: feeAmount,
        commission15Percent: 0,
        status: 'Completed',
        transactionRef: transactionRef || `STRIPE-${paymentId}`,
        methodDetails: `Stripe Card (${maskedCard}) - Cardholder: ${cardholderName.trim()}`,
        approvedBy: 'Stripe Gateway'
      });

      try {
        await Notification.create({
          userId: String(req.user._id),
          recipientId: req.user._id,
          senderId: req.user._id,
          sender: 'GymSync Billing',
          type: 'system',
          title: 'Gym Facility is Now Online! 🟢',
          message: `Your annual partner fee of Rs. ${feeAmount} for "${gym.name}" has been confirmed via Stripe Card. Your facility is now LIVE and visible to trainees on Explore Gyms!`,
          link: `/gym/${gym._id}`,
          relatedId: String(gym._id),
          isRead: false
        });
      } catch (nErr) {
        console.warn('Failed to send notification for annual fee card payment:', nErr.message);
      }

      return res.json({
        success: true,
        isPendingApproval: false,
        message: `Annual partner listing fee of Rs. ${feeAmount} confirmed via Card! "${gym.name}" is now online and publicly visible.`,
        gym: {
          _id: gym._id,
          name: gym.name,
          branchName: gym.branchName || gym.name,
          approvalStatus: gym.approvalStatus,
          annualSubscriptionFee: gym.annualSubscriptionFee,
          subscriptionPaid: true,
          subscriptionPaidAt: gym.subscriptionPaidAt,
          subscriptionExpiresAt: gym.subscriptionExpiresAt,
          subscriptionPaymentMethod: 'Card',
          isOnline: true,
          listingStatus: 'Online'
        }
      });
    } else {
      // Manual payment method: Easypaisa / JazzCash / BankTransfer
      // MUST NOT go live automatically! Requires Admin manual verification.
      if (!transactionRef || !transactionRef.trim()) {
        return res.status(400).json({ 
          message: `Transaction ID (TID) / receipt reference is required for ${paymentMethod} payment.` 
        });
      }

      const effectiveTid = transactionRef.trim();

      gym.annualSubscriptionFee = feeAmount;
      gym.subscriptionPaid = false;
      gym.subscriptionPaidAt = null;
      gym.subscriptionExpiresAt = null;
      gym.subscriptionPaymentMethod = paymentMethod;
      gym.isOnline = false;
      gym.listingStatus = 'Pending Verification';
      await gym.save();

      const paymentId = `FEE-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

      await Payment.create({
        paymentId,
        userId: req.user._id,
        userName: req.user.name,
        customerEmail: req.user.email,
        gymId: gym._id,
        gymName: gym.name,
        paymentType: 'AnnualGymListingFee',
        paymentMethod,
        amount: feeAmount,
        commission15Percent: 0,
        status: 'PendingApproval',
        transactionRef: effectiveTid,
        methodDetails: `Annual Partner Listing Fee (Rs. ${feeAmount}/year) via ${paymentMethod} (TID: ${effectiveTid}) - Awaiting Admin Verification`,
        approvedBy: ''
      });

      try {
        await Notification.create({
          userId: String(req.user._id),
          recipientId: req.user._id,
          senderId: req.user._id,
          sender: 'GymSync Billing',
          type: 'system',
          title: 'Payment Awaiting Admin Verification ⏳',
          message: `Your payment receipt of Rs. ${feeAmount} for "${gym.name}" (via ${paymentMethod}, TID: ${effectiveTid}) has been submitted. Administration will verify your transaction before taking your facility online.`,
          link: '/gym-owner',
          relatedId: String(gym._id),
          isRead: false
        });
      } catch (nErr) {
        console.warn('Failed to send notification for annual fee manual payment:', nErr.message);
      }

      return res.json({
        success: true,
        isPendingApproval: true,
        message: `Payment receipt submitted successfully! Admin will verify your transaction (TID: ${effectiveTid}) before publishing your facility online.`,
        gym: {
          _id: gym._id,
          name: gym.name,
          branchName: gym.branchName || gym.name,
          approvalStatus: gym.approvalStatus,
          annualSubscriptionFee: gym.annualSubscriptionFee,
          subscriptionPaid: false,
          subscriptionPaidAt: null,
          subscriptionExpiresAt: null,
          subscriptionPaymentMethod: paymentMethod,
          isOnline: false,
          listingStatus: 'Pending Verification'
        }
      });
    }
  } catch (error) {
    console.error('payAnnualGymFee error:', error);
    return res.status(500).json({ message: 'Failed to process annual partner fee' });
  }
};

// @desc    Get all membership payments (Pending Online TID, Pending Cash, and Completed) for owner's gyms
// @route   GET /api/gym-owner/payments
// @access  Private / GymOwner
export const getGymOwnerPayments = async (req, res) => {
  try {
    const ownerGyms = await Gym.find({
      $or: [
        { owner: req.user._id },
        { ownerName: req.user.name }
      ]
    }).select('_id name');

    const gymIds = ownerGyms.map(g => g._id);
    const gymNames = ownerGyms.map(g => g.name);

    const payments = await Payment.find({
      $or: [
        { gymId: { $in: gymIds } },
        { gymName: { $in: gymNames } }
      ],
      paymentType: 'GymMembership'
    }).sort({ createdAt: -1 });

    const pendingOnline = payments.filter(p => p.status === 'PendingApproval' && p.paymentMethod !== 'Cash');
    const pendingCash = payments.filter(p => p.status === 'PendingCash' || (p.status === 'PendingApproval' && p.paymentMethod === 'Cash'));
    const completed = payments.filter(p => p.status === 'Completed');
    const rejected = payments.filter(p => p.status === 'Rejected');

    const totalCollected = completed.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

    return res.json({
      success: true,
      pendingOnline,
      pendingCash,
      completed,
      rejected,
      stats: {
        totalCollected,
        pendingOnlineCount: pendingOnline.length,
        pendingCashCount: pendingCash.length,
        completedCount: completed.length
      }
    });
  } catch (error) {
    console.error('getGymOwnerPayments error:', error);
    return res.status(500).json({ message: 'Failed to fetch facility payments' });
  }
};

// @desc    Gym Owner verifies TID or confirms on-site cash payment, activating member
// @route   POST /api/gym-owner/payments/:id/confirm
// @access  Private / GymOwner
export const confirmMemberPayment = async (req, res) => {
  try {
    const { id } = req.params;
    const payment = await Payment.findById(id);

    if (!payment) {
      return res.status(404).json({ message: 'Payment record not found' });
    }

    // Authorization check: User must own the gym or be Admin
    const ownerGyms = await Gym.find({
      $or: [
        { owner: req.user._id },
        { ownerName: req.user.name }
      ]
    }).select('_id name');
    const gymNames = ownerGyms.map(g => g.name);
    const gymIds = ownerGyms.map(g => String(g._id));

    const isAuthorized = (payment.gymId && gymIds.includes(String(payment.gymId))) ||
                         gymNames.includes(payment.gymName) ||
                         ['Admin', 'SuperAdmin'].includes(req.user.role);

    if (!isAuthorized) {
      return res.status(403).json({ message: 'Not authorized to confirm payments for this facility' });
    }

    if (payment.status === 'Completed') {
      return res.status(409).json({ message: 'This booking/payment is already approved and confirmed.' });
    }

    // Re-check strict time slot capacity BEFORE approving so one spot = strictly one person
    const targetGymForSlot = await Gym.findOne({
      $or: [
        ...(payment.gymId ? [{ _id: payment.gymId }] : []),
        { name: payment.gymName }
      ]
    });

    if (
      targetGymForSlot &&
      payment.timeSlot &&
      Array.isArray(targetGymForSlot.timeSlots) &&
      targetGymForSlot.timeSlots.some(s => s.isActive !== false)
    ) {
      const slotInfo = await checkSlotAvailability(targetGymForSlot, {
        timeSlotId: payment.timeSlotId,
        timeSlot: payment.timeSlot
      });
      if (slotInfo && slotInfo.isFull) {
        return res.status(409).json({
          message: `Cannot approve: time slot "${slotInfo.label}" is already FULL or LOCKED (${slotInfo.confirmedCount}/${slotInfo.maxCapacity}).`
        });
      }
    }

    payment.status = 'Completed';
    payment.approvedBy = req.user.name || 'Facility Management';
    if (req.body?.cashDueNote) {
      payment.cashDueNote = String(req.body.cashDueNote).trim().slice(0, 300);
    }
    await payment.save();

    // Auto-lock exclusive slot in SlotLocked mode so nobody else can double-book
    if (targetGymForSlot && targetGymForSlot.bookingMode === 'SlotLocked' && payment.timeSlot) {
      const slotDoc = (targetGymForSlot.timeSlots || []).find(
        s => (payment.timeSlotId && String(s._id) === String(payment.timeSlotId)) ||
             s.label.toLowerCase() === String(payment.timeSlot).trim().toLowerCase()
      );
      if (slotDoc) {
        slotDoc.isLocked = true;
        slotDoc.lockedByNote = `Booked & confirmed for ${payment.userName}`;
        await targetGymForSlot.save();
      }
    }

    // Activate trainee user membership
    let user = null;
    if (payment.userId) {
      user = await User.findById(payment.userId);
    }
    if (!user && payment.userName) {
      user = await User.findOne({ name: payment.userName });
    }

    if (user) {
      const startDate = payment.joiningDate ? new Date(payment.joiningDate) : new Date();
      const expiresAt = new Date(startDate);
      expiresAt.setMonth(expiresAt.getMonth() + (payment.membershipType === 'Yearly' ? 12 : 1));

      const isFuture = startDate > new Date();
      if (isFuture) {
        user.futureSubscribedGymName = payment.gymName;
        user.futureSubscriptionDate = startDate;
      } else {
        user.futureSubscribedGymName = null;
        user.futureSubscriptionDate = null;
      }

      user.isSubscribed = true;
      user.subscribedGymName = payment.gymName;
      user.gymMembershipType = payment.membershipType || 'Monthly';
      user.gymJoiningDate = startDate;
      user.gymMembershipExpiresAt = expiresAt;
      await user.save();

      // Notify Trainee
      try {
        await Notification.create({
          userId: String(user._id),
          recipientId: user._id,
          senderId: req.user._id,
          sender: req.user.name || 'Gym Management',
          type: 'system',
          title: 'Membership Confirmed! 🏋️',
          message: `Your ${payment.paymentMethod === 'Cash' ? 'cash' : 'online'} payment for "${payment.gymName}" (${payment.membershipType} Pass) has been confirmed! Membership is active from ${startDate.toLocaleDateString()} to ${expiresAt.toLocaleDateString()}.`,
          link: '/your-gym',
          isRead: false
        });
      } catch (nErr) {
        console.warn('Failed to send trainee notification:', nErr.message);
      }
    }

    return res.json({
      success: true,
      message: `Payment confirmed for ${payment.userName}! Membership activated.`,
      payment
    });
  } catch (error) {
    console.error('confirmMemberPayment error:', error);
    return res.status(500).json({ message: 'Failed to confirm member payment' });
  }
};

// @desc    Facility Owner manually locks or unlocks a time slot
// @route   PUT /api/gym-owner/gym/:id/slots/:slotId/lock
// @access  Private / GymOwner, Admin
export const toggleFacilitySlotLock = async (req, res) => {
  try {
    const { id, slotId } = req.params;
    const { isLocked, note = '' } = req.body || {};

    const gym = await Gym.findById(id);
    if (!gym) return res.status(404).json({ message: 'Facility not found' });

    const isOwner = (gym.owner && String(gym.owner) === String(req.user._id)) ||
                    gym.ownerName === req.user.name ||
                    ['Admin', 'SuperAdmin'].includes(req.user.role);
    if (!isOwner) return res.status(403).json({ message: 'Not authorized to manage slots for this facility' });

    const slot = gym.timeSlots.id(slotId);
    if (!slot) return res.status(404).json({ message: 'Time slot not found' });

    slot.isLocked = Boolean(isLocked);
    slot.lockedByNote = slot.isLocked ? String(note || 'Locked by facility owner').trim().slice(0, 200) : '';
    await gym.save();

    return res.json({
      success: true,
      message: slot.isLocked ? `Slot "${slot.label}" is now LOCKED.` : `Slot "${slot.label}" is now UNLOCKED.`,
      slot
    });
  } catch (error) {
    console.error('toggleFacilitySlotLock error:', error);
    return res.status(500).json({ message: 'Failed to update slot lock status' });
  }
};

// @desc    Gym Owner rejects invalid TID or unpaid cash booking
// @route   POST /api/gym-owner/payments/:id/reject
// @access  Private / GymOwner
export const rejectMemberPayment = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason = 'Transaction reference could not be verified' } = req.body;
    const payment = await Payment.findById(id);

    if (!payment) {
      return res.status(404).json({ message: 'Payment record not found' });
    }

    // Authorization check: caller must own the target gym or be Admin/SuperAdmin
    const ownerGyms = await Gym.find({
      $or: [
        { owner: req.user._id },
        { ownerName: req.user.name }
      ]
    }).select('_id name');
    const gymNames = ownerGyms.map(g => g.name);
    const gymIds = ownerGyms.map(g => String(g._id));

    const isAuthorized = (payment.gymId && gymIds.includes(String(payment.gymId))) ||
                         gymNames.includes(payment.gymName) ||
                         isAdminRole(req.user?.role);

    if (!isAuthorized) {
      return res.status(403).json({ message: 'Not authorized to reject payments for this facility' });
    }

    payment.status = 'Rejected';
    payment.methodDetails = (payment.methodDetails || '') + ` | Rejected: ${reason}`;
    await payment.save();

    if (payment.userId) {
      try {
        await Notification.create({
          userId: String(payment.userId),
          recipientId: payment.userId,
          senderId: req.user._id,
          sender: req.user.name || 'Gym Management',
          type: 'system',
          title: 'Membership Payment Rejected ⚠️',
          message: `Your payment of Rs. ${payment.amount} for "${payment.gymName}" was rejected by management: ${reason}`,
          link: '/explore-gyms',
          isRead: false
        });
      } catch (nErr) {
        console.warn('Failed to send rejection notification:', nErr.message);
      }
    }

    return res.json({ success: true, message: 'Payment rejected', payment });
  } catch (error) {
    console.error('rejectMemberPayment error:', error);
    return res.status(500).json({ message: 'Failed to reject payment' });
  }
};

// @desc    Get all active & upcoming members enrolled in owner's facilities
// @route   GET /api/gym-owner/members
// @access  Private / GymOwner
export const getGymOwnerMembers = async (req, res) => {
  try {
    const ownerGyms = await Gym.find({
      $or: [
        { owner: req.user._id },
        { ownerName: req.user.name }
      ]
    }).select('_id name');

    const gymNames = ownerGyms.map(g => g.name);

    const subscribedUsers = await User.find({
      $or: [
        { subscribedGymName: { $in: gymNames } },
        { futureSubscribedGymName: { $in: gymNames } }
      ]
    }).select('name email phone profilePic subscribedGymName gymMembershipType gymJoiningDate gymMembershipExpiresAt futureSubscribedGymName futureSubscriptionDate isSubscribed');

    const now = new Date();
    const formatted = subscribedUsers.map(u => {
      const isExpired = u.gymMembershipExpiresAt && new Date(u.gymMembershipExpiresAt) < now;
      const isFuture = u.gymJoiningDate && new Date(u.gymJoiningDate) > now;
      let memberStatus = 'Active';
      if (isExpired) memberStatus = 'Expired';
      else if (isFuture) memberStatus = 'Upcoming';

      return {
        _id: u._id,
        name: u.name,
        email: u.email,
        phone: u.phone || 'N/A',
        profilePic: u.profilePic,
        gymName: u.subscribedGymName || u.futureSubscribedGymName,
        membershipType: u.gymMembershipType || 'Monthly',
        joiningDate: u.gymJoiningDate,
        expiresAt: u.gymMembershipExpiresAt,
        futureJoiningDate: u.futureSubscriptionDate,
        status: memberStatus
      };
    });

    return res.json({ success: true, members: formatted });
  } catch (error) {
    console.error('getGymOwnerMembers error:', error);
    return res.status(500).json({ message: 'Failed to fetch gym members' });
  }
};
