import mongoose from 'mongoose';

const siteContentSectionSchema = new mongoose.Schema({
  heading: { type: String, required: true },
  body: { type: String, required: true },
}, { _id: false });

const siteContentSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, trim: true, index: true },
  title: { type: String, default: '' },
  intro: { type: String, default: '' },
  sections: { type: [siteContentSectionSchema], default: [] },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  updatedBy: { type: String, default: 'system' },
}, { timestamps: true });

export default mongoose.model('SiteContent', siteContentSchema);
