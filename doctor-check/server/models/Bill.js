import mongoose from 'mongoose'

const billItemSchema = new mongoose.Schema(
  {
    itemType: {
      type: String,
      enum: ['consultation', 'investigation', 'procedure', 'medicine', 'other'],
      default: 'consultation',
    },
    name: { type: String, required: true, trim: true },
    category: { type: String, default: '' }, // e.g. Radiology, Pathology, Consultation
    quantity: { type: Number, default: 1, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    totalPrice: { type: Number, required: true, min: 0 },
    notes: { type: String, default: '' },
  },
  { _id: true }
)

const billPaymentRecordSchema = new mongoose.Schema(
  {
    paymentId: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    paymentMethod: {
      type: String,
      enum: ['cash', 'upi', 'card', 'online'],
      required: true,
      default: 'cash',
    },
    transactionReference: { type: String, default: '' },
    paidAt: { type: Date, default: Date.now },
    receivedBy: { type: String, default: 'Doctor / Clinic Desk' },
    notes: { type: String, default: '' },
  },
  { _id: true }
)

const billSchema = new mongoose.Schema(
  {
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
      index: true,
    },
    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Appointment',
      index: true,
    },
    visitId: {
      type: String,
      default: '',
      index: true,
    },
    source: {
      type: String,
      enum: ['online', 'walk-in'],
      default: 'walk-in',
      index: true,
    },
    items: [billItemSchema],
    subtotal: {
      type: Number,
      required: true,
      default: 0,
    },
    discount: {
      discountType: { type: String, enum: ['flat', 'percentage'], default: 'flat' },
      value: { type: Number, default: 0 },
      amount: { type: Number, default: 0 },
    },
    taxDetails: {
      gstRate: { type: Number, default: 0 },
      cgst: { type: Number, default: 0 },
      sgst: { type: Number, default: 0 },
      taxAmount: { type: Number, default: 0 },
    },
    finalAmount: {
      type: Number,
      required: true,
      default: 0,
    },
    amountPaid: {
      type: Number,
      required: true,
      default: 0,
    },
    balanceDue: {
      type: Number,
      required: true,
      default: 0,
    },
    paymentStatus: {
      type: String,
      enum: ['paid', 'pending', 'partially-paid', 'cancelled'],
      default: 'pending',
      index: true,
    },
    paymentMethod: {
      type: String,
      enum: ['cash', 'upi', 'card', 'online', 'mixed', 'unpaid'],
      default: 'cash',
    },
    paymentId: {
      type: String,
      sparse: true,
      index: true,
    },
    payments: [billPaymentRecordSchema],
    notes: { type: String, default: '' },
  },
  { timestamps: true }
)

// Auto-sync status and balance before saving
billSchema.pre('save', function (next) {
  const finalAmt = Math.max(Number(this.finalAmount) || 0, 0)
  const paidAmt = Math.max(Number(this.amountPaid) || 0, 0)
  this.balanceDue = Math.max(Math.round((finalAmt - paidAmt) * 100) / 100, 0)

  if (this.paymentStatus !== 'cancelled') {
    if (paidAmt >= finalAmt && finalAmt > 0) {
      this.paymentStatus = 'paid'
    } else if (paidAmt > 0 && paidAmt < finalAmt) {
      this.paymentStatus = 'partially-paid'
    } else if (paidAmt === 0 && finalAmt > 0) {
      this.paymentStatus = 'pending'
    }
  }
  if (typeof next === 'function') {
    next()
  }
})

export default mongoose.model('Bill', billSchema)

