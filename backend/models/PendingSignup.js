import mongoose from 'mongoose';

const pendingSignupSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: {
    type: String,
    enum: ['User', 'GymOwner'],
    default: 'User',
  },
  otpCode: { type: String, required: true },
  otpExpiresAt: { type: Date, required: true },
  otpAttempts: { type: Number, default: 0 },
  lastOtpSentAt: { type: Date, default: Date.now },
  expiresAt: {
    type: Date,
    default: () => new Date(Date.now() + 24 * 60 * 60 * 1000),
    index: { expires: 0 },
  },
}, {
  timestamps: true,
  collection: 'pending_signups',
});

pendingSignupSchema.index({ email: 1, role: 1 }, { unique: true });

const PendingSignup = mongoose.models.PendingSignup || mongoose.model('PendingSignup', pendingSignupSchema);
export default PendingSignup;
