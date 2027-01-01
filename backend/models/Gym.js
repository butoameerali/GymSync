import mongoose from 'mongoose';

const gymSchema = new mongoose.Schema({
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false
  },
  ownerName: { type: String, required: true },
  ownerEmail: { type: String, default: '' },
  name: { type: String, required: true },
  location: { type: String, default: 'Location Pending' },
  description: { type: String, default: '' },
  facilities: [String],
  equipmentImages: [String],
  equipmentStatus: [{
    name: String,
    category: { 
      type: String, 
      default: 'General' 
    },
    status: { type: String, default: 'Available' },
    quantity: { type: Number, default: 1 },
    notes: String
  }],
  dynamicItems: [{
    name: { type: String, required: true, trim: true },
    itemType: { type: String, default: '', trim: true },
    quantity: { type: Number, default: 1, min: 0 },
    details: { type: String, default: '' },
    status: { type: String, default: 'Available' }
  }],
  trainerIncluded: { type: Boolean, default: false },
  trainerPolicy: {
    guidanceTrainer: { type: Boolean, default: false },        // free general guide trainer (not personal)
    personalTrainer: { type: Boolean, default: false },        // personal trainer available
    personalTrainerMonthlyFee: { type: Number, default: 0, min: 0 },
    notes: { type: String, default: '', maxlength: 300 }
  },
  organization: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Organization',
    required: false,
    index: true
  },
  branchName: { type: String, default: '' },
  city: { type: String, default: '' },
  country: { type: String, default: 'Pakistan' },
  address: { type: String, default: '' },
  coordinates: {
    lat: { type: Number, default: null },
    lng: { type: Number, default: null }
  },
  placeId: { type: String, default: '' },
  googleMapsUrl: { type: String, default: '' },
  gymType: { type: String, default: '' },
  isFree: { type: Boolean, default: false },
  pricingPlans: [{
    label: { type: String, trim: true },
    durationValue: { type: Number, default: 1 },
    durationUnit: { type: String, default: 'month', trim: true },
    price: { type: Number, default: 0, min: 0 }
  }],
  contactPhone: { type: String, default: '' },
  contactEmail: { type: String, default: '' },
  logo: { type: String, default: '' },
  photos: [String],
  verificationApplication: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'VerificationApplication'
  },
  approvalStatus: { 
    type: String, 
    enum: ['Approved', 'Pending', 'Rejected', 'Draft', 'Pending Review', 'Under Review', 'More Information Required', 'Suspended'], 
    default: 'Approved' 
  },
  approvedBy: { type: String, default: '' },
  rejectionReason: { type: String, default: '' },
  todayTrainingTip: {
    today: { type: String },
    tomorrow: { type: String }
  },
  monthlyFee: { type: Number, default: 0, min: 0 },
  hourlyRate: { type: Number, default: 0, min: 0 },
  bookingMode: {
    type: String,
    enum: ['OpenAccess', 'SlotLocked'],
    default: 'OpenAccess'
  },
  ownerPaymentAccounts: {
    jazzCash: {
      enabled: { type: Boolean, default: false },
      accountTitle: { type: String, default: '', trim: true },
      accountNumber: { type: String, default: '', trim: true }
    },
    easypaisa: {
      enabled: { type: Boolean, default: false },
      accountTitle: { type: String, default: '', trim: true },
      accountNumber: { type: String, default: '', trim: true }
    },
    bankTransfer: {
      enabled: { type: Boolean, default: false },
      bankName: { type: String, default: '', trim: true },
      accountTitle: { type: String, default: '', trim: true },
      accountNumber: { type: String, default: '', trim: true },
      iban: { type: String, default: '', trim: true }
    },
    cashPolicyNote: { type: String, default: 'Facility owner will message/confirm when cash payment is due before locking your slot.' }
  },
  admissionFee: { type: Number, default: 0 },
  securityDeposit: { type: Number, default: 0, min: 0 },
  securityDepositRefundable: { type: Boolean, default: true },
  offersYearlyPlan: { type: Boolean, default: false },
  yearlyDiscountPercent: { type: Number, default: 0, min: 0, max: 50 },
  bankDetails: { type: String, default: '' },
  equipmentList: [String],
  timings: {
    weekday: { type: String, default: '6:00 AM - 10:00 PM' },
    weekend: { type: String, default: '8:00 AM - 8:00 PM' }
  },
  timeSlots: [{
    label: { type: String, required: true, trim: true },       // e.g. "Morning 7:00 AM - 8:00 AM"
    startTime: { type: String, default: '', trim: true },      // e.g. "07:00"
    endTime: { type: String, default: '', trim: true },        // e.g. "08:00"
    maxCapacity: { type: Number, required: true, min: 1, default: 10 },
    isActive: { type: Boolean, default: true },
    isLocked: { type: Boolean, default: false },
    lockedByNote: { type: String, default: '' }
  }],
  requireOwnerApproval: { type: Boolean, default: true },
  femaleFriendly: { type: Boolean, default: false },
  femaleTrainerAvailable: { type: Boolean, default: false },
  ladiesHours: { type: String, default: '' },
  annualSubscriptionFee: { type: Number, default: 20 },
  subscriptionPaid: { type: Boolean, default: false },
  subscriptionPaidAt: { type: Date, default: null },
  subscriptionExpiresAt: { type: Date, default: null },
  subscriptionPaymentMethod: { type: String, default: '' },
  isOnline: { type: Boolean, default: false },
  listingStatus: { 
    type: String, 
    enum: ['Offline', 'Pending Verification', 'Pending Payment', 'PendingPayment', 'Online', 'Suspended'], 
    default: 'Offline' 
  }
}, { timestamps: true });

gymSchema.index({ owner: 1 });
gymSchema.index({ name: 1 });
gymSchema.index({ approvalStatus: 1 });

export default mongoose.model('Gym', gymSchema);
