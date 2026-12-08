import mongoose from 'mongoose'

const appointmentSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
    date: { type: String, required: true }, // "YYYY-MM-DD"
    slot: { type: String, required: true }, // "9:00 am" or "Walk-in (09:45 AM)"
    source: {
      type: String,
      enum: ['online', 'walk-in'],
      default: 'online',
      index: true,
    },
    visitId: {
      type: String,
      sparse: true,
      index: true,
    },
    reason: { type: String, default: '' },
    status: {
      type: String,
      enum: [
        'pending',
        'confirmed',
        'waiting',
        'in-consultation',
        'completed',
        'cancelled',
        'rejected',
        'doctor-unavailable',
      ],
      default: 'pending',
      index: true,
    },
    // Appointment Delay Management
    delayMinutes: { type: Number, default: 0 },
    delayReason: { type: String, default: '' },
    estimatedSlot: { type: String, default: '' },

    // Financial & Payment Tracking
    payment: {
      mode: { type: String, enum: ['cash', 'card', 'online', 'upi', 'unpaid'], default: 'cash' },
      status: { type: String, enum: ['pending', 'paid', 'partially-paid', 'refunded'], default: 'pending' },
      amount: Number,
      paymentId: { type: String, sparse: true, index: true },
      transactionId: { type: String, default: '' },
      invoiceNumber: { type: String, default: '' },
      paidAt: Date,
      taxDetails: {
        subtotal: Number,
        gstRate: { type: Number, default: 0 },
        cgst: { type: Number, default: 0 },
        sgst: { type: Number, default: 0 },
        igst: { type: Number, default: 0 },
        discount: { type: Number, default: 0 },
        finalAmount: Number,
      },
    },

    // Reference to dedicated Bill document (multi-item billing)
    bill: { type: mongoose.Schema.Types.ObjectId, ref: 'Bill' },

    // Section A: Patient Vitals
    vitals: {
      bloodPressure: { type: String, default: '' }, // e.g. "120/80 mmHg"
      pulseRate: { type: Number, default: null }, // bpm
      temperature: { type: Number, default: null }, // °F
      spO2: { type: Number, default: null }, // %
      weight: { type: Number, default: null }, // kg
      height: { type: Number, default: null }, // cm
      respiratoryRate: { type: Number, default: null }, // breaths/min
      bmi: { type: Number, default: null }, // auto-calculated kg/m^2
    },

    // Section B: Clinical Information
    clinicalInfo: {
      chiefComplaints: { type: String, default: '' },
      symptomsDuration: { type: String, default: '' },
      medicalHistory: { type: String, default: '' },
      allergies: { type: String, default: '' },
      currentMedications: { type: String, default: '' },
      clinicalExamination: { type: String, default: '' },
    },

    // Advanced Clinical Prescription Module (Section C)
    prescription: {
      symptoms: { type: String, default: '' },
      diagnosis: { type: String, default: '' },
      clinicalNotes: { type: String, default: '' },
      treatment: { type: String, default: '' },
      medicines: [
        {
          name: { type: String, required: true },
          strength: { type: String, default: '' }, // e.g. "500 mg", "10 mg"
          dosage: { type: String, default: '1' }, // e.g. "1 tablet"
          unit: { type: String, default: 'Tablet' }, // Tablet, Capsule, Syrup, ml, mg, g, Drops, Injection, Cream, Ointment, Inhaler, Other/Custom
          frequency: { type: String, default: '1-0-1' }, // 1-0-1, Once daily, TDS, SOS
          duration: { type: String, default: '5 Days' },
          quantity: { type: String, default: '' },
          foodTiming: { type: String, default: 'After food' }, // Before food, After food, With food, Empty stomach
          instructions: { type: String, default: '' },
        },
      ],
      investigations: [
        {
          category: {
            type: String,
            enum: ['Radiology', 'Pathology', 'Cardiology', 'Other'],
            default: 'Other',
          },
          testName: { type: String, required: true }, // X-Ray, Blood Test, CBC, MRI, CT Scan, Ultrasound, ECG, Urine Test, Custom
          bodyPartOrDetails: { type: String, default: '' }, // e.g. "Chest", "Lumbar Spine", "Fasting Lipid Profile"
          viewSpecification: { type: String, default: '' }, // e.g. "PA View", "AP View", "Lateral View"
          instructions: { type: String, default: '' }, // e.g. "12 hours fasting required"
        },
      ],
      advice: { type: String, default: '' },
      notes: { type: String, default: '' },
      followUpDate: { type: String, default: '' },
      signature: {
        doctorName: { type: String, default: '' },
        registrationNumber: { type: String, default: '' },
        signedAt: { type: Date },
        isSigned: { type: Boolean, default: true },
      },
      createdAt: { type: Date, default: Date.now },
    },

    rescheduledFrom: { date: String, slot: String },
    cancelledAt: Date,
    cancelReason: String,
  },
  { timestamps: true }
)

appointmentSchema.index(
  { doctor: 1, date: 1, slot: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $nin: ['cancelled', 'rejected', 'doctor-unavailable'] },
    },
  }
)

export default mongoose.model('Appointment', appointmentSchema)
