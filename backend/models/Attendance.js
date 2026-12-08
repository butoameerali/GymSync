import mongoose from 'mongoose';

const attendanceSchema = new mongoose.Schema({
  gymId: { type: String, required: true },
  memberId: { type: String, required: true },
  memberName: { type: String, required: true },
  attendeeType: { type: String, enum: ['Member', 'Trainer'], default: 'Member' },
  dateKey: { type: String, index: true },
  checkInTime: { type: Date, default: Date.now },
  checkOutTime: { type: Date },
  status: { type: String, enum: ['CheckedIn', 'CheckedOut'], default: 'CheckedIn' },
  recordedBy: { type: String, default: '' },
  recordedById: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  notes: { type: String, default: '' }
}, {
  timestamps: true
});

const Attendance = mongoose.model('Attendance', attendanceSchema);
export default Attendance;
