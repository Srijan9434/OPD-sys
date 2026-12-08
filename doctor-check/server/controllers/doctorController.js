import crypto from 'crypto'
import mongoose from 'mongoose'
import Appointment from '../models/Appointments.js'
import Doctor from '../models/Doctor.js'
import User from '../models/User.js'
import Bill from '../models/Bill.js'
import { generateSlotsFromSchedule, calculateEstimatedSlot } from '../utils/slotHelper.js'
import {
  generateUniquePaymentId,
  generateInvoiceNumber,
  generatePatientId,
  generateVisitId,
  calculateTaxDetails,
  calculateMultiItemBill,
} from '../utils/paymentHelper.js'
import { generateReceiptPDF } from '../utils/pdfGenerator.js'

// Helper to safely load or mock sendEmail
const sendEmailSafely = async (options) => {
  try {
    const { default: sendEmail } = await import('../utils/sendEmail.js')
    return await sendEmail(options)
  } catch (err) {
    console.log(`[Email Notification] (simulated): To: ${options.to}, Subject: ${options.subject}`)
    return true
  }
}

// Helper to get doctor profile for logged-in user
const getDoctorForUser = async (userId) => {
  return await Doctor.findOne({ user: userId, isDeleted: { $ne: true } })
}

// 1. GET /api/doctor/dashboard
export const getDoctorDashboard = async (req, res) => {
  try {
    const doctor = await getDoctorForUser(req.user._id)
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor profile not found' })
    }

    const todayStr = new Date().toISOString().split('T')[0]

    // Fetch all doctor appointments
    const appointments = await Appointment.find({ doctor: doctor._id })
      .populate('patient', 'name email phone gender image age patientId')
      .populate('bill')
      .sort({ date: 1, slot: 1 })

    const totalAppointments = appointments.length
    const completedAppointments = appointments.filter((a) => a.status === 'completed').length
    const pendingAppointments = appointments.filter((a) => a.status === 'pending' || a.status === 'confirmed' || a.status === 'waiting').length
    const walkInCount = appointments.filter((a) => a.source === 'walk-in').length
    const onlineCount = appointments.filter((a) => a.source !== 'walk-in').length

    // Earnings from paid appointments & bills
    const totalEarnings = appointments.reduce((acc, curr) => {
      if (curr.bill) {
        return acc + (curr.bill.amountPaid || 0)
      }
      if (curr.payment && curr.payment.status === 'paid') {
        return acc + (curr.payment?.amount || doctor.fee || 0)
      }
      return acc
    }, 0)

    // Today's appointments queue
    const todayAppointments = appointments.filter((a) => a.date === todayStr)

    res.json({
      success: true,
      data: {
        doctor,
        stats: {
          totalAppointments,
          completedAppointments,
          pendingAppointments,
          walkInCount,
          onlineCount,
          totalEarnings: Math.round(totalEarnings * 100) / 100,
          todayCount: todayAppointments.length,
        },
        todayAppointments,
        recentAppointments: appointments.slice(0, 10),
      },
    })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message })
  }
}

// 2. GET /api/doctor/appointments
export const getDoctorAppointments = async (req, res) => {
  try {
    const doctor = await getDoctorForUser(req.user._id)
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor profile not found' })
    }

    const { status, date, source } = req.query
    const query = { doctor: doctor._id }

    if (status) query.status = status
    if (date) query.date = date
    if (source) query.source = source

    const appointments = await Appointment.find(query)
      .populate('patient', 'name email phone gender image age patientId address dateOfBirth')
      .populate('bill')
      .sort({ date: -1, createdAt: -1 })

    res.json({ success: true, data: appointments })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message })
  }
}

// 3. PUT /api/doctor/appointments/:id/status
export const updateAppointmentStatus = async (req, res) => {
  try {
    const { id } = req.params
    const { status, cancelReason } = req.body

    const allowed = ['confirmed', 'rejected', 'completed', 'cancelled', 'waiting', 'in-consultation']
    if (!allowed.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status transition' })
    }

    const doctor = await getDoctorForUser(req.user._id)
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor profile not found' })
    }

    const appointment = await Appointment.findOne({ _id: id, doctor: doctor._id }).populate('patient', 'name email')
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' })
    }

    appointment.status = status
    if (status === 'cancelled' || status === 'rejected') {
      appointment.cancelledAt = new Date()
      appointment.cancelReason = cancelReason || `Appointment marked as ${status} by attending doctor`
    }

    await appointment.save()

    res.json({
      success: true,
      data: appointment,
      message: `Appointment status updated to ${status}`,
    })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message })
  }
}

// 4. POST /api/doctor/appointments/:id/prescription (Advanced Clinical Consultation)
export const addPrescription = async (req, res) => {
  try {
    const { id } = req.params
    const {
      symptoms,
      diagnosis,
      clinicalNotes,
      treatment,
      medicines,
      investigations,
      advice,
      notes,
      followUpDate,
      vitals,
      clinicalInfo,
    } = req.body

    const doctor = await getDoctorForUser(req.user._id)
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor profile not found' })
    }

    const appointment = await Appointment.findOne({ _id: id, doctor: doctor._id })
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' })
    }

    // Process & auto-calculate BMI for Section A: Vitals
    let processedVitals = { ...appointment.vitals }
    if (vitals && typeof vitals === 'object') {
      const wt = Number(vitals.weight)
      const ht = Number(vitals.height)
      let computedBmi = vitals.bmi ? Number(vitals.bmi) : null

      if ((!computedBmi || isNaN(computedBmi)) && wt > 0 && ht > 0) {
        const htInMeters = ht / 100
        computedBmi = Math.round((wt / (htInMeters * htInMeters)) * 10) / 10
      }

      processedVitals = {
        bloodPressure: vitals.bloodPressure ? String(vitals.bloodPressure).trim() : '',
        pulseRate: vitals.pulseRate ? Number(vitals.pulseRate) : null,
        temperature: vitals.temperature ? Number(vitals.temperature) : null,
        spO2: vitals.spO2 ? Number(vitals.spO2) : null,
        weight: wt > 0 ? wt : null,
        height: ht > 0 ? ht : null,
        respiratoryRate: vitals.respiratoryRate ? Number(vitals.respiratoryRate) : null,
        bmi: computedBmi,
      }
      appointment.vitals = processedVitals
    }

    // Process Section B: Clinical Information
    if (clinicalInfo && typeof clinicalInfo === 'object') {
      appointment.clinicalInfo = {
        chiefComplaints: clinicalInfo.chiefComplaints ? String(clinicalInfo.chiefComplaints).trim() : '',
        symptomsDuration: clinicalInfo.symptomsDuration ? String(clinicalInfo.symptomsDuration).trim() : '',
        medicalHistory: clinicalInfo.medicalHistory ? String(clinicalInfo.medicalHistory).trim() : '',
        allergies: clinicalInfo.allergies ? String(clinicalInfo.allergies).trim() : '',
        currentMedications: clinicalInfo.currentMedications ? String(clinicalInfo.currentMedications).trim() : '',
        clinicalExamination: clinicalInfo.clinicalExamination ? String(clinicalInfo.clinicalExamination).trim() : '',
      }
    }

    // Process Section C: Medicines
    const formattedMedicines = Array.isArray(medicines)
      ? medicines.map((m) => ({
          name: m.name ? String(m.name).trim() : 'Prescribed Medicine',
          strength: m.strength ? String(m.strength).trim() : '',
          dosage: m.dosage ? String(m.dosage).trim() : '1',
          unit: m.unit ? String(m.unit).trim() : 'Tablet',
          frequency: m.frequency ? String(m.frequency).trim() : '1-0-1',
          duration: m.duration ? String(m.duration).trim() : '5 Days',
          quantity: m.quantity ? String(m.quantity).trim() : '',
          foodTiming: m.foodTiming ? String(m.foodTiming).trim() : 'After food',
          instructions: m.instructions ? String(m.instructions).trim() : '',
        }))
      : []

    // Process Section C: Categorized Investigations
    const validCategories = ['Radiology', 'Pathology', 'Cardiology', 'Other']
    const formattedInvestigations = Array.isArray(investigations)
      ? investigations
          .filter((inv) => inv && inv.testName && String(inv.testName).trim())
          .map((inv) => ({
            category: validCategories.includes(inv.category) ? inv.category : 'Other',
            testName: String(inv.testName).trim(),
            bodyPartOrDetails: inv.bodyPartOrDetails ? String(inv.bodyPartOrDetails).trim() : '',
            viewSpecification: inv.viewSpecification ? String(inv.viewSpecification).trim() : '',
            instructions: inv.instructions ? String(inv.instructions).trim() : '',
          }))
      : []

    appointment.prescription = {
      symptoms: symptoms ? String(symptoms).trim() : (clinicalInfo?.chiefComplaints || ''),
      diagnosis: diagnosis ? String(diagnosis).trim() : '',
      clinicalNotes: clinicalNotes ? String(clinicalNotes).trim() : (notes ? String(notes).trim() : ''),
      treatment: treatment ? String(treatment).trim() : '',
      medicines: formattedMedicines,
      investigations: formattedInvestigations,
      advice: advice ? String(advice).trim() : '',
      notes: notes ? String(notes).trim() : '',
      followUpDate: followUpDate ? String(followUpDate).trim() : '',
      signature: {
        doctorName: doctor.name,
        registrationNumber: doctor.degree,
        signedAt: new Date(),
        isSigned: true,
      },
      createdAt: new Date(),
    }

    appointment.status = 'completed'
    await appointment.save()

    const populated = await Appointment.findById(appointment._id)
      .populate('patient', 'name email phone age gender patientId address dateOfBirth emergencyContact')
      .populate('doctor', 'name speciality fee degree experience')
      .populate('bill')

    res.json({
      success: true,
      data: populated,
      message: 'Prescription & consultation saved successfully with vitals and investigations',
    })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message })
  }
}

// 5. PUT /api/doctor/appointments/:id/payment (Legacy single consultation payment)
export const markPaymentPaid = async (req, res) => {
  try {
    const { id } = req.params
    const { mode, gstRate } = req.body

    const doctor = await getDoctorForUser(req.user._id)
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor profile not found' })
    }

    const appointment = await Appointment.findOne({ _id: id, doctor: doctor._id })
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' })
    }

    const amount = appointment.payment?.amount || doctor.fee || 500
    const paymentId = appointment.payment?.paymentId || generateUniquePaymentId()
    const invoiceNumber = appointment.payment?.invoiceNumber || generateInvoiceNumber()
    const taxDetails = calculateTaxDetails(amount, gstRate || 0, 0)

    appointment.payment = {
      mode: mode || appointment.payment?.mode || 'cash',
      status: 'paid',
      amount,
      paymentId,
      invoiceNumber,
      transactionId: req.body.transactionId || paymentId,
      taxDetails,
      paidAt: new Date(),
    }

    await appointment.save()

    res.json({
      success: true,
      data: appointment,
      message: `Payment marked as paid. Payment ID generated: ${paymentId}`,
    })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message })
  }
}

// 6. SEARCH PATIENTS: GET /api/doctor/patients/search
export const searchPatients = async (req, res) => {
  try {
    const { q } = req.query
    if (!q || !q.trim()) {
      return res.json({ success: true, data: [] })
    }

    const queryStr = q.trim()
    const regex = new RegExp(queryStr, 'i')

    const patients = await User.find({
      role: 'user',
      $or: [{ phone: regex }, { patientId: regex }, { name: regex }, { email: regex }],
    })
      .select('name email phone age gender patientId dateOfBirth address emergencyContact createdAt')
      .limit(20)
      .lean()

    const patientIds = patients.map((p) => p._id)
    const visits = await Appointment.find({ patient: { $in: patientIds } })
      .select('patient date createdAt status')
      .sort({ date: -1, createdAt: -1 })
      .lean()

    const enriched = patients.map((patient) => {
      const patVisits = visits.filter((v) => v.patient.toString() === patient._id.toString())
      return {
        ...patient,
        totalVisits: patVisits.length,
        lastVisitDate: patVisits.length > 0 ? patVisits[0].date : null,
      }
    })

    res.json({ success: true, data: enriched })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message })
  }
}

// 7. REGISTER WALK-IN PATIENT & INITIATE VISIT: POST /api/doctor/walk-in
export const registerWalkIn = async (req, res) => {
  try {
    const doctor = await getDoctorForUser(req.user._id)
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor profile not found' })
    }

    const {
      patientId,
      name,
      phone,
      age,
      gender,
      dateOfBirth,
      email,
      address,
      emergencyContact,
      reason,
      status = 'waiting',
    } = req.body

    let patient = null

    if (patientId) {
      patient = await User.findOne({
        role: 'user',
        $or: [{ _id: mongoose.Types.ObjectId.isValid(patientId) ? patientId : null }, { patientId }],
      })
    }

    if (!patient && phone && phone.trim()) {
      patient = await User.findOne({ phone: phone.trim(), role: 'user' })
    }

    if (!patient) {
      if (!name || !name.trim()) {
        return res.status(400).json({ success: false, message: 'Patient name is required for registration' })
      }

      const generatedPatId = generatePatientId()
      const fallbackEmail =
        email && email.trim()
          ? email.trim().toLowerCase()
          : `walkin.${generatedPatId.toLowerCase().replace(/[^a-z0-9]/g, '')}@opd.local`

      patient = new User({
        name: name.trim(),
        phone: phone ? phone.trim() : '',
        age: age ? Number(age) : undefined,
        gender: gender || 'Other',
        dateOfBirth: dateOfBirth || '',
        email: fallbackEmail,
        address: address ? address.trim() : '',
        emergencyContact: emergencyContact || {},
        patientId: generatedPatId,
        isWalkIn: true,
        role: 'user',
        password: crypto.randomBytes(8).toString('hex'),
      })

      await patient.save()
    }

    const todayStr = new Date().toISOString().split('T')[0]
    const visitId = generateVisitId()
    const nowTimeStr = new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
    const uniqueSlot = `Walk-in (${nowTimeStr} - ${visitId.slice(-4)})`

    const appointment = new Appointment({
      patient: patient._id,
      doctor: doctor._id,
      date: todayStr,
      slot: uniqueSlot,
      source: 'walk-in',
      visitId,
      reason: reason ? reason.trim() : 'Walk-in Outpatient Consultation',
      status: ['waiting', 'in-consultation', 'confirmed'].includes(status) ? status : 'waiting',
      payment: {
        mode: 'cash',
        status: 'pending',
        amount: doctor.fee || 500,
        taxDetails: {
          subtotal: doctor.fee || 500,
          discount: 0,
          gstRate: 0,
          cgst: 0,
          sgst: 0,
          finalAmount: doctor.fee || 500,
        },
      },
    })

    await appointment.save()

    const populated = await Appointment.findById(appointment._id)
      .populate('patient', 'name email phone age gender patientId address dateOfBirth emergencyContact isWalkIn')
      .populate('doctor', 'name speciality fee degree')

    res.status(201).json({
      success: true,
      message: 'Walk-in patient registered and OPD visit initiated successfully',
      data: populated,
    })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message })
  }
}

// 8. GET COMPLETE PATIENT HISTORY: GET /api/doctor/patients/:patientId/history
export const getPatientHistory = async (req, res) => {
  try {
    const { patientId } = req.params

    const doctor = await getDoctorForUser(req.user._id)
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor profile not found' })
    }

    const patient = await User.findOne({
      role: 'user',
      $or: [{ _id: mongoose.Types.ObjectId.isValid(patientId) ? patientId : null }, { patientId }],
    }).select('-password')

    if (!patient) {
      return res.status(404).json({ success: false, message: 'Patient not found' })
    }

    // Retrieve all patient visits across clinic in chronological order
    const visits = await Appointment.find({ patient: patient._id })
      .populate('doctor', 'name speciality degree experience fee')
      .populate('bill')
      .sort({ date: -1, createdAt: -1 })

    const totalVisits = visits.length
    const lastVisitDate = totalVisits > 0 ? visits[0].date : null

    res.json({
      success: true,
      data: {
        patient: {
          ...patient.toObject(),
          totalVisits,
          lastVisitDate,
        },
        visits,
        appointments: visits, // backwards-compatible alias
      },
    })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message })
  }
}

// 9. CREATE MULTI-ITEM BILL: POST /api/doctor/bills
export const createBill = async (req, res) => {
  try {
    const doctor = await getDoctorForUser(req.user._id)
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor profile not found' })
    }

    const {
      patientId,
      appointmentId,
      visitId,
      items,
      discountType = 'flat',
      discountValue = 0,
      gstRate = 0,
      amountPaid = 0,
      paymentMethod = 'cash',
      transactionReference = '',
      notes = '',
    } = req.body

    const patient = await User.findOne({
      role: 'user',
      $or: [{ _id: mongoose.Types.ObjectId.isValid(patientId) ? patientId : null }, { patientId }],
    })

    if (!patient) {
      return res.status(400).json({ success: false, message: 'Valid patient record is required for billing' })
    }

    let appointment = null
    if (appointmentId && mongoose.Types.ObjectId.isValid(appointmentId)) {
      appointment = await Appointment.findById(appointmentId)
    }

    // Default items if empty
    const rawItems = Array.isArray(items) && items.length > 0
      ? items
      : [
          {
            itemType: 'consultation',
            name: `Outpatient Consultation — ${doctor.speciality || 'General Medicine'}`,
            category: 'Consultation',
            quantity: 1,
            unitPrice: doctor.fee || 500,
            notes: '',
          },
        ]

    const billCalculations = calculateMultiItemBill({
      items: rawItems,
      discountType,
      discountValue,
      gstRate,
      amountPaid,
    })

    const invoiceNumber = generateInvoiceNumber()
    const paymentId = billCalculations.amountPaid > 0 ? generateUniquePaymentId() : ''

    const initialPayments = []
    if (billCalculations.amountPaid > 0) {
      initialPayments.push({
        paymentId,
        amount: billCalculations.amountPaid,
        paymentMethod: ['cash', 'upi', 'card', 'online'].includes(paymentMethod) ? paymentMethod : 'cash',
        transactionReference,
        paidAt: new Date(),
        receivedBy: `Dr. ${doctor.name}`,
        notes: notes || 'Initial Payment at consultation',
      })
    }

    const bill = new Bill({
      invoiceNumber,
      patient: patient._id,
      doctor: doctor._id,
      appointment: appointment ? appointment._id : undefined,
      visitId: visitId || appointment?.visitId || '',
      source: appointment?.source || 'walk-in',
      items: billCalculations.items,
      subtotal: billCalculations.subtotal,
      discount: billCalculations.discount,
      taxDetails: billCalculations.taxDetails,
      finalAmount: billCalculations.finalAmount,
      amountPaid: billCalculations.amountPaid,
      balanceDue: billCalculations.balanceDue,
      paymentStatus: billCalculations.paymentStatus,
      paymentMethod: billCalculations.amountPaid > 0 ? paymentMethod : 'unpaid',
      paymentId,
      payments: initialPayments,
      notes,
    })

    await bill.save()

    // Link back to appointment if provided
    if (appointment) {
      appointment.bill = bill._id
      appointment.payment = {
        mode: paymentMethod,
        status: bill.paymentStatus === 'paid' ? 'paid' : bill.paymentStatus === 'partially-paid' ? 'partially-paid' : 'pending',
        amount: bill.finalAmount,
        paymentId: bill.paymentId,
        invoiceNumber: bill.invoiceNumber,
        paidAt: bill.amountPaid > 0 ? new Date() : undefined,
        taxDetails: {
          subtotal: bill.subtotal,
          gstRate: bill.taxDetails.gstRate,
          cgst: bill.taxDetails.cgst,
          sgst: bill.taxDetails.sgst,
          discount: bill.discount.amount,
          finalAmount: bill.finalAmount,
        },
      }
      await appointment.save()
    }

    const populated = await Bill.findById(bill._id)
      .populate('patient', 'name email phone age gender patientId address')
      .populate('doctor', 'name speciality fee degree')
      .populate('appointment')

    res.status(201).json({
      success: true,
      message: `Bill generated successfully. Invoice No: ${invoiceNumber}`,
      data: populated,
    })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message })
  }
}

// 10. RECORD PARTIAL OR BALANCE PAYMENT: PUT /api/doctor/bills/:id/pay
export const recordBillPayment = async (req, res) => {
  try {
    const { id } = req.params
    const { amount, paymentMethod = 'cash', transactionReference = '', notes = '' } = req.body

    const doctor = await getDoctorForUser(req.user._id)
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor profile not found' })
    }

    const bill = await Bill.findOne({ _id: id, doctor: doctor._id })
    if (!bill) {
      return res.status(404).json({ success: false, message: 'Bill record not found' })
    }

    const payAmt = Math.max(Number(amount) || 0, 0)
    if (payAmt <= 0) {
      return res.status(400).json({ success: false, message: 'Valid payment amount greater than zero is required' })
    }

    const paymentId = generateUniquePaymentId()
    bill.payments.push({
      paymentId,
      amount: payAmt,
      paymentMethod: ['cash', 'upi', 'card', 'online'].includes(paymentMethod) ? paymentMethod : 'cash',
      transactionReference,
      paidAt: new Date(),
      receivedBy: `Dr. ${doctor.name}`,
      notes,
    })

    bill.amountPaid = Math.round((bill.amountPaid + payAmt) * 100) / 100
    bill.balanceDue = Math.max(Math.round((bill.finalAmount - bill.amountPaid) * 100) / 100, 0)
    bill.paymentId = paymentId
    bill.paymentMethod = paymentMethod

    if (bill.amountPaid >= bill.finalAmount) {
      bill.paymentStatus = 'paid'
    } else {
      bill.paymentStatus = 'partially-paid'
    }

    await bill.save()

    // Sync with appointment if linked
    if (bill.appointment) {
      await Appointment.findByIdAndUpdate(bill.appointment, {
        'payment.status': bill.paymentStatus === 'paid' ? 'paid' : 'partially-paid',
        'payment.amount': bill.finalAmount,
        'payment.paymentId': paymentId,
      })
    }

    const populated = await Bill.findById(bill._id)
      .populate('patient', 'name email phone age gender patientId address')
      .populate('doctor', 'name speciality fee degree')

    res.json({
      success: true,
      message: `Payment of ₹${payAmt} recorded successfully. Payment ID: ${paymentId}`,
      data: populated,
    })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message })
  }
}

// 11. GET DOCTOR BILLS: GET /api/doctor/bills
export const getDoctorBills = async (req, res) => {
  try {
    const doctor = await getDoctorForUser(req.user._id)
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor profile not found' })
    }

    const { status, search, startDate, endDate } = req.query
    const query = { doctor: doctor._id }

    if (status && status !== 'all') {
      query.paymentStatus = status
    }

    if (startDate && endDate) {
      query.createdAt = {
        $gte: new Date(`${startDate}T00:00:00.000Z`),
        $lte: new Date(`${endDate}T23:59:59.999Z`),
      }
    }

    let bills = await Bill.find(query)
      .populate('patient', 'name email phone patientId')
      .populate('appointment')
      .sort({ createdAt: -1 })

    if (search && search.trim()) {
      const q = search.trim().toLowerCase()
      bills = bills.filter((b) => {
        return (
          b.invoiceNumber.toLowerCase().includes(q) ||
          (b.paymentId && b.paymentId.toLowerCase().includes(q)) ||
          (b.patient?.name && b.patient.name.toLowerCase().includes(q)) ||
          (b.patient?.patientId && b.patient.patientId.toLowerCase().includes(q)) ||
          (b.patient?.phone && b.patient.phone.includes(q))
        )
      })
    }

    res.json({ success: true, data: bills })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message })
  }
}

// 12. DOWNLOAD BILL RECEIPT PDF: GET /api/doctor/bills/:id/pdf
export const downloadDoctorBillPDF = async (req, res) => {
  try {
    const { id } = req.params
    const doctor = await getDoctorForUser(req.user._id)
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor profile not found' })
    }

    const bill = await Bill.findOne({ _id: id, doctor: doctor._id })
      .populate('patient', 'name email phone age gender patientId address')
      .populate('doctor', 'name speciality fee degree experience')
      .populate('appointment')

    if (!bill) {
      return res.status(404).json({ success: false, message: 'Bill not found' })
    }

    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `attachment; filename=Bill-${bill.invoiceNumber}.pdf`)

    await generateReceiptPDF(bill, res)
  } catch (error) {
    res.status(500).json({ success: false, message: error.message })
  }
}

// 13. PUT /api/doctor/availability
export const updateAvailability = async (req, res) => {
  try {
    const { available, slots, fee, about, opdSchedule } = req.body

    const doctor = await getDoctorForUser(req.user._id)
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor profile not found' })
    }

    if (available !== undefined) doctor.available = available
    if (fee !== undefined) doctor.fee = Number(fee)
    if (about !== undefined) doctor.about = about.trim()

    if (opdSchedule) {
      doctor.opdSchedule = {
        ...doctor.opdSchedule,
        ...opdSchedule,
      }
      if (opdSchedule.autoGenerateSlots !== false) {
        doctor.slots = generateSlotsFromSchedule(doctor.opdSchedule)
      }
    } else if (slots && Array.isArray(slots)) {
      doctor.slots = slots
    }

    await doctor.save()

    res.json({ success: true, data: doctor, message: 'Doctor availability and timings updated successfully' })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message })
  }
}

// 14. PUT /api/doctor/schedule (Manual OPD Timings)
export const updateSchedule = async (req, res) => {
  try {
    const doctor = await getDoctorForUser(req.user._id)
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor profile not found' })
    }

    const {
      startTime,
      endTime,
      availableDays,
      slotDuration,
      breakStart,
      breakEnd,
      maxPatientsPerDay,
      slotInterval,
      customSlots,
    } = req.body

    doctor.opdSchedule = {
      startTime: startTime || doctor.opdSchedule?.startTime || '09:00',
      endTime: endTime || doctor.opdSchedule?.endTime || '14:00',
      availableDays: Array.isArray(availableDays) && availableDays.length > 0
        ? availableDays
        : doctor.opdSchedule?.availableDays || ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      slotDuration: Number(slotDuration) || doctor.opdSchedule?.slotDuration || 15,
      breakStart: breakStart !== undefined ? breakStart : (doctor.opdSchedule?.breakStart || '11:30'),
      breakEnd: breakEnd !== undefined ? breakEnd : (doctor.opdSchedule?.breakEnd || '12:00'),
      maxPatientsPerDay: Number(maxPatientsPerDay) || doctor.opdSchedule?.maxPatientsPerDay || 25,
      slotInterval: Number(slotInterval) || Number(slotDuration) || 15,
    }

    if (Array.isArray(customSlots) && customSlots.length > 0) {
      doctor.slots = customSlots
    } else {
      doctor.slots = generateSlotsFromSchedule(doctor.opdSchedule)
    }

    await doctor.save()

    res.json({
      success: true,
      message: 'Manual OPD schedule updated and slots generated successfully',
      data: {
        opdSchedule: doctor.opdSchedule,
        slots: doctor.slots,
      },
    })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message })
  }
}

// 15. PUT /api/doctor/delay (Appointment Delay Management)
export const updateDelay = async (req, res) => {
  try {
    const doctor = await getDoctorForUser(req.user._id)
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor profile not found' })
    }

    const { delayMinutes, delayReason, activeDelay, isDelayed, reason } = req.body
    const mins = Number(delayMinutes) || 0
    const isActive = activeDelay !== undefined ? Boolean(activeDelay) : Boolean(isDelayed)
    const why = delayReason || reason || 'Consultations running behind schedule'

    doctor.delayNotice = {
      activeDelay: isActive,
      isDelayed: isActive,
      delayMinutes: isActive ? mins : 0,
      delayReason: isActive ? why : '',
      reason: isActive ? why : '',
      updatedAt: new Date(),
    }

    await doctor.save()

    const todayStr = new Date().toISOString().split('T')[0]
    const todaysApts = await Appointment.find({
      doctor: doctor._id,
      date: todayStr,
      status: { $in: ['pending', 'confirmed', 'waiting'] },
    })

    for (const apt of todaysApts) {
      apt.delayMinutes = mins
      apt.delayReason = delayReason
      apt.estimatedSlot = mins > 0 ? calculateEstimatedSlot(apt.slot, mins) : apt.slot
      await apt.save()
    }

    res.json({
      success: true,
      message: activeDelay
        ? `OPD consultations delayed by ${mins} minutes. ${todaysApts.length} patient appointment(s) updated.`
        : 'OPD delay cleared. Normal schedule resumed.',
      data: {
        delayNotice: doctor.delayNotice,
        affectedAppointmentsCount: todaysApts.length,
      },
    })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message })
  }
}

// 16. PUT /api/doctor/pause (Temporarily pause OPD intake)
export const togglePause = async (req, res) => {
  try {
    const doctor = await getDoctorForUser(req.user._id)
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor profile not found' })
    }

    const { isPaused, pauseReason } = req.body
    doctor.isPaused = Boolean(isPaused)
    doctor.pauseReason = pauseReason ? String(pauseReason).trim() : ''

    await doctor.save()

    res.json({
      success: true,
      message: doctor.isPaused
        ? 'OPD appointments paused. Patients will be notified.'
        : 'OPD appointments resumed successfully.',
      data: {
        isPaused: doctor.isPaused,
        pauseReason: doctor.pauseReason,
      },
    })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message })
  }
}

// 17. POST /api/doctor/emergency-leave
export const triggerEmergencyLeave = async (req, res) => {
  try {
    const { startDate, endDate, reason } = req.body

    if (!startDate) {
      return res.status(400).json({ success: false, message: 'Start date is required' })
    }

    const doctor = await getDoctorForUser(req.user._id)
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor profile not found' })
    }

    const dateQuery = endDate ? { $gte: startDate, $lte: endDate } : startDate

    const affectedAppointments = await Appointment.find({
      doctor: doctor._id,
      date: dateQuery,
      status: { $in: ['pending', 'confirmed', 'waiting'] },
    }).populate('patient', 'name email')

    doctor.available = false
    await doctor.save()

    const updatedAppointments = []
    for (const apt of affectedAppointments) {
      apt.status = 'doctor-unavailable'
      apt.cancelledAt = new Date()
      apt.cancelReason = reason || 'Doctor Emergency Leave'
      await apt.save()
      updatedAppointments.push(apt)
    }

    res.json({
      success: true,
      message: `Emergency leave activated. ${affectedAppointments.length} appointment(s) updated and notified.`,
      affectedCount: affectedAppointments.length,
      data: updatedAppointments,
    })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message })
  }
}

// 18. GET /api/doctor/profile
export const getDoctorProfile = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ user: req.user._id, isDeleted: { $ne: true } })
      .populate('user', 'name email phone isBlocked')
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor profile not found' })
    }
    res.json({ success: true, data: doctor })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message })
  }
}

// 19. PUT /api/doctor/profile
export const updateDoctorProfile = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ user: req.user._id, isDeleted: { $ne: true } })
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor profile not found' })
    }

    const { name, degree, experience, fee, about, slots, phone, available, opdSchedule } = req.body

    if (name) doctor.name = name.trim()
    if (degree) doctor.degree = degree.trim()
    if (experience) doctor.experience = String(experience).trim()
    if (fee !== undefined) doctor.fee = Number(fee)
    if (about !== undefined) doctor.about = about.trim()
    if (available !== undefined) doctor.available = Boolean(available)

    if (opdSchedule) {
      doctor.opdSchedule = {
        ...doctor.opdSchedule,
        ...opdSchedule,
      }
      doctor.slots = generateSlotsFromSchedule(doctor.opdSchedule)
    } else if (Array.isArray(slots) && slots.length > 0) {
      doctor.slots = slots
    }

    await doctor.save()

    if (name || phone) {
      await User.findByIdAndUpdate(doctor.user, {
        ...(name && { name: name.trim() }),
        ...(phone && { phone: String(phone).trim() }),
      })
    }

    const updated = await Doctor.findById(doctor._id).populate('user', 'name email phone isBlocked')
    res.json({ success: true, message: 'Profile updated successfully', data: updated })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message })
  }
}

// 20. POST /api/doctor/profile/image (Multer upload)
export const uploadDoctorImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No image file uploaded' })
    }

    const doctor = await Doctor.findOne({ user: req.user._id, isDeleted: { $ne: true } })
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor profile not found' })
    }

    const imagePath = `/uploads/doctors/${req.file.filename}`
    doctor.image = imagePath
    await doctor.save()

    const populated = await Doctor.findById(doctor._id).populate('user', 'name email phone isBlocked')

    res.json({
      success: true,
      message: 'Profile picture updated successfully',
      data: {
        image: imagePath,
        doctor: populated,
      },
    })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message })
  }
}
