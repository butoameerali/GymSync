import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema({
  paymentId: { type: String, required: true, unique: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  userName: { type: String, required: true },
  gymId: { type: mongoose.Schema.Types.ObjectId, ref: 'Gym', default: null },
  gymName: { type: String, default: 'GymSync Platform' },
  paymentType: { 
    type: String, 
    enum: ['GymMembership', 'GymRegistration', 'PlatformSubscription', 'StoreOrder', 'AnnualGymListingFee'], 
    default: 'GymMembership' 
  },
  paymentMethod: { 
    type: String, 
    enum: ['Stripe', 'Easypaisa', 'JazzCash', 'Card', 'Cash', 'BankTransfer', 'Online'], 
    required: true 
  },
  amount: { type: Number, required: true },
  commission15Percent: { type: Number, default: 0 },
  status: { 
    type: String, 
    enum: ['Completed', 'PendingApproval', 'PendingCash', 'Rejected'], 
    default: 'PendingApproval' 
  },
  screenshotUrl: { type: String, default: '' },
  transactionRef: { type: String, default: undefined },
  methodDetails: { type: String, default: '' },
  startNextMonth: { type: Boolean, default: false },
  membershipType: { type: String, enum: ['Monthly', 'Yearly', 'Hourly'], default: 'Monthly' },
  bookingDate: { type: Date, default: null },
  hoursCount: { type: Number, default: 1, min: 1 },
  cashDueNote: { type: String, default: '' },
  joiningDate: { type: Date, default: null },
  membershipExpiresAt: { type: Date, default: null },
  timeSlot: { type: String, default: '', trim: true },
  timeSlotId: { type: mongoose.Schema.Types.ObjectId, default: null },
  approvedBy: { type: String, default: '' },
  trackingCode: { type: String, default: undefined },
  customerEmail: { type: String, default: '' },
  customerPhone: { type: String, default: '' },
  cardholderName: { type: String, default: '' }
}, { timestamps: true });

paymentSchema.pre('validate', function() {
  if (this.transactionRef === '') this.transactionRef = undefined;
  if (this.trackingCode === '') this.trackingCode = undefined;
});

paymentSchema.index({ transactionRef: 1 }, { unique: true, sparse: true });
paymentSchema.index({ trackingCode: 1 }, { unique: true, sparse: true });

export default mongoose.model('Payment', paymentSchema);
