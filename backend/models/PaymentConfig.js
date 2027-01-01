import mongoose from 'mongoose';

const paymentConfigSchema = new mongoose.Schema({
  method: {
    type: String,
    enum: ['Stripe', 'Easypaisa', 'JazzCash', 'BankTransfer', 'Cash', 'PlatformFee'],
    required: true,
    unique: true
  },
  isEnabled: { type: Boolean, default: true },
  accountNumber: { type: String, default: '' },
  bankDetails: { type: String, default: '' },
  notes: { type: String, default: '' },
  amount: { type: Number, default: 20 },
  durationMonths: { type: Number, default: 12, min: 1 },
  scope: {
    type: String,
    enum: ['Store', 'Facility', 'PlatformFee', 'All'],
    default: 'All'
  }
}, { timestamps: true });

export default mongoose.model('PaymentConfig', paymentConfigSchema);
