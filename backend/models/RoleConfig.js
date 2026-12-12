import mongoose from 'mongoose';

const navItemSchema = new mongoose.Schema({
  id: { type: String, required: true },
  label: { type: String, required: true },
  icon: { type: String, required: true },
}, { _id: false });

const roleConfigSchema = new mongoose.Schema({
  role: { type: String, required: true, unique: true, trim: true, index: true },
  navigation: { type: [navItemSchema], default: [] },
  permissions: { type: mongoose.Schema.Types.Mixed, default: {} },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

export default mongoose.model('RoleConfig', roleConfigSchema);
