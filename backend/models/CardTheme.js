import mongoose from 'mongoose';

const cardThemeSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, trim: true },
  name: { type: String, required: true, trim: true },
  swatch: { type: String, required: true },
  accent: { type: String, default: '#3b82f6' },
  accentDark: { type: String, default: '#1d4ed8' },
  text: { type: String, required: true },
  subText: { type: String, required: true },
  surfaceGradient: { type: String, default: '' },
  surfaceBg: { type: String, required: true },
  surfaceSecondary: { type: String, required: true },
  borderColor: { type: String, required: true },
  pillBg: { type: String, required: true },
  pillText: { type: String, required: true },
  tileBg: { type: String, required: true },
  tileBorder: { type: String, required: true },
  btnBg: { type: String, required: true },
  btnText: { type: String, required: true },
  photoFrameBg: { type: String, default: '' },
  photoBg: { type: String, required: true },
  isDark: { type: Boolean, default: true },
  isActive: { type: Boolean, default: true },
  order: { type: Number, default: 0 },
}, { timestamps: true });

export default mongoose.model('CardTheme', cardThemeSchema);
