import mongoose from 'mongoose'
import crypto from 'crypto'

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: function () {
        return !this.isWalkIn
      },
      minlength: 6,
      select: false,
    },
    role: { type: String, enum: ['user', 'doctor', 'admin'], default: 'user' },
    phone: { type: String, default: '', index: true },
    age: Number,
    gender: { type: String, enum: ['Male', 'Female', 'Other', ''], default: '' },
    dateOfBirth: { type: String, default: '' },
    address: { type: String, default: '' },
    emergencyContact: {
      name: { type: String, default: '' },
      phone: { type: String, default: '' },
      relation: { type: String, default: '' },
    },
    patientId: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
    },
    isWalkIn: { type: Boolean, default: false },
    isBlocked: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    resetPasswordToken: String,
    resetPasswordExpires: Date,
  },
  { timestamps: true }
)

// Pre-save hook to ensure every patient has a human-readable unique patientId
userSchema.pre('save', function (next) {
  if (this.role === 'user' && !this.patientId) {
    const timestamp = Date.now().toString().slice(-6)
    const randomSuffix = crypto.randomBytes(2).toString('hex').toUpperCase()
    this.patientId = `PAT-${timestamp}-${randomSuffix}`
  }
  // If walk-in patient lacks an email, provide an internal deterministic email placeholder
  if (this.isWalkIn && !this.email) {
    const suffix = this.patientId || crypto.randomBytes(4).toString('hex')
    this.email = `walkin.${suffix.toLowerCase().replace(/[^a-z0-9]/g, '')}@opd.local`
  }
  if (typeof next === 'function') {
    next()
  }
})

export default mongoose.model('User', userSchema)
