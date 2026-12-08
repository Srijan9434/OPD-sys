import mongoose from 'mongoose'

const doctorSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    name: { type: String, required: true },
    speciality: { type: String, required: true },
    degree: { type: String, default: 'MBBS' },
    experience: { type: String, default: '' },
    fee: { type: Number, required: true },
    available: { type: Boolean, default: true },
    image: { type: String, default: '' },
    about: { type: String, default: '' },
    slots: {
      type: [String],
      default: [
        '8:00 am',
        '8:30 am',
        '9:00 am',
        '9:30 am',
        '10:00 am',
        '10:30 am',
        '11:00 am',
        '11:30 am',
      ],
    },
    // Flexible OPD Timings & Schedule
    opdSchedule: {
      startTime: { type: String, default: '09:00' },
      endTime: { type: String, default: '14:00' },
      availableDays: {
        type: [String],
        default: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      },
      slotDuration: { type: Number, default: 15 }, // in minutes
      breakStart: { type: String, default: '11:30' },
      breakEnd: { type: String, default: '12:00' },
      maxPatientsPerDay: { type: Number, default: 25 },
      slotInterval: { type: Number, default: 15 },
    },
    // Appointment Delay & Queue Control
    delayNotice: {
      isDelayed: { type: Boolean, default: false },
      delayMinutes: { type: Number, default: 0 },
      reason: { type: String, default: '' },
      updatedAt: { type: Date },
    },
    isPaused: { type: Boolean, default: false },
    pauseReason: { type: String, default: '' },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
)

export default mongoose.model('Doctor', doctorSchema)
