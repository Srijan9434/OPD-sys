import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import User from '../models/User.js'
import Doctor from '../models/Doctor.js'
import Appointment from '../models/Appointments.js'
import Speciality from '../models/Speciality.js'
import Bill from '../models/Bill.js'
import { generateUniquePaymentId } from '../utils/paymentHelper.js'
import { generateReceiptPDF } from '../utils/pdfGenerator.js'
import {
  buildOpdReportData,
  exportReportToCSV,
  exportReportToExcel,
  exportReportToPDF,
} from '../utils/reportGenerator.js'

// GET /api/admin/dashboard
export const getAdminDashboard = async (req, res) => {
  try {
    const todayStr = new Date().toISOString().split('T')[0]

    const [
      totalPatients,
      totalDoctors,
      totalAppointments,
      todayAppointments,
      pendingAppointments,
      confirmedAppointments,
      completedAppointments,
      cancelledAppointments,
      waitingQueue,
      inConsultation,
      recentAppointments,
      specialitiesCount,
    ] = await Promise.all([
      User.countDocuments({ role: 'user' }),
      Doctor.countDocuments(),
      Appointment.countDocuments(),
      Appointment.countDocuments({ date: todayStr }),
      Appointment.countDocuments({ status: 'pending' }),
      Appointment.countDocuments({ status: 'confirmed' }),
      Appointment.countDocuments({ status: 'completed' }),
      Appointment.countDocuments({ status: 'cancelled' }),
      Appointment.countDocuments({ date: todayStr, status: 'waiting' }),
      Appointment.countDocuments({ date: todayStr, status: 'in-consultation' }),
      Appointment.find()
        .populate('patient', 'name email phone')
        .populate('doctor', 'name speciality fee')
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      Speciality.countDocuments({ isActive: true }),
    ])

    // Calculate revenue collected vs pending
    const revenueAgg = await Appointment.aggregate([
      {
        $group: {
          _id: '$payment.status',
          totalAmount: { $sum: '$payment.amount' },
          count: { $sum: 1 },
        },
      },
    ])

    let totalRevenue = 0
    let pendingRevenue = 0
    revenueAgg.forEach((r) => {
      if (r._id === 'paid') totalRevenue = r.totalAmount
      else pendingRevenue += r.totalAmount
    })

    res.json({
      success: true,
      data: {
        stats: {
          totalPatients,
          totalDoctors,
          totalAppointments,
          todayAppointments,
          pendingAppointments,
          confirmedAppointments,
          completedAppointments,
          cancelledAppointments,
          waitingQueue,
          inConsultation,
          totalRevenue,
          pendingRevenue,
          specialitiesCount,
        },
        recentAppointments,
      },
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// GET /api/admin/patients
export const getPatients = async (req, res) => {
  try {
    const { q } = req.query
    const filter = { role: 'user' }

    if (q && q.trim()) {
      const term = q.trim()
      filter.$or = [
        { name: { $regex: term, $options: 'i' } },
        { email: { $regex: term, $options: 'i' } },
        { phone: { $regex: term, $options: 'i' } },
      ]
    }

    const patients = await User.find(filter)
      .select('-password -resetPasswordToken -resetPasswordExpires')
      .sort({ createdAt: -1 })
      .lean()

    res.json({
      success: true,
      count: patients.length,
      data: patients,
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// GET /api/admin/patients/:id
export const getPatientDetails = async (req, res) => {
  try {
    const { id } = req.params
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid patient ID format' })
    }

    const patient = await User.findById(id).select('-password -resetPasswordToken -resetPasswordExpires').lean()
    if (!patient || patient.role !== 'user') {
      return res.status(404).json({ success: false, message: 'Patient not found' })
    }

    const appointments = await Appointment.find({ patient: id })
      .populate('doctor', 'name speciality fee')
      .sort({ date: -1, slot: -1 })
      .lean()

    res.json({
      success: true,
      data: {
        patient,
        appointments,
      },
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// POST /api/admin/patients
export const createPatient = async (req, res) => {
  try {
    const { name, email, password, phone, age, gender } = req.body
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password are required' })
    }

    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' })
    }

    const normalizedEmail = String(email).trim().toLowerCase()
    const existing = await User.findOne({ email: normalizedEmail })
    if (existing) {
      return res.status(409).json({ success: false, message: 'User with this email already exists' })
    }

    const hashedPassword = await bcrypt.hash(password, 10)
    const patient = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      phone: phone ? String(phone).trim() : '',
      age: age ? Number(age) : undefined,
      gender: gender || '',
      role: 'user',
    })

    const cleanUser = patient.toObject()
    delete cleanUser.password

    res.status(201).json({
      success: true,
      message: 'Patient registered successfully',
      data: cleanUser,
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// PUT /api/admin/patients/:id/status
export const togglePatientStatus = async (req, res) => {
  try {
    const { id } = req.params
    const patient = await User.findById(id)
    if (!patient || patient.role !== 'user') {
      return res.status(404).json({ success: false, message: 'Patient not found' })
    }

    patient.isBlocked = !patient.isBlocked
    await patient.save()

    res.json({
      success: true,
      message: `Patient account ${patient.isBlocked ? 'deactivated' : 'activated'} successfully`,
      data: { isBlocked: patient.isBlocked },
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// GET /api/admin/doctors
export const getDoctors = async (req, res) => {
  try {
    const { q, speciality } = req.query
    const filter = {}

    if (speciality && speciality !== 'All') {
      filter.speciality = { $regex: `^${speciality.trim()}$`, $options: 'i' }
    }

    if (q && q.trim()) {
      const term = q.trim()
      filter.$or = [
        { name: { $regex: term, $options: 'i' } },
        { speciality: { $regex: term, $options: 'i' } },
      ]
    }

    const doctors = await Doctor.find(filter)
      .populate('user', 'name email phone isBlocked')
      .sort({ createdAt: -1 })
      .lean()

    res.json({
      success: true,
      count: doctors.length,
      data: doctors,
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// POST /api/admin/doctors
export const createDoctor = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      phone,
      speciality,
      degree,
      experience,
      fee,
      about,
      slots,
      image,
    } = req.body

    if (!name || !email || !password || !speciality || fee === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, password, speciality, and fee are required',
      })
    }

    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' })
    }

    const normalizedEmail = String(email).trim().toLowerCase()
    const existing = await User.findOne({ email: normalizedEmail })
    if (existing) {
      return res.status(409).json({ success: false, message: 'User with this email already exists' })
    }

    const defaultSlots = [
      '8:00 am',
      '8:30 am',
      '9:00 am',
      '9:30 am',
      '10:00 am',
      '10:30 am',
      '11:00 am',
      '11:30 am',
    ]

    const parsedSlots = Array.isArray(slots) && slots.length > 0 ? slots : defaultSlots

    const hashedPassword = await bcrypt.hash(password, 10)
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      phone: phone ? String(phone).trim() : '',
      role: 'doctor',
    })

    const doctor = await Doctor.create({
      user: user._id,
      name: name.trim(),
      speciality: speciality.trim(),
      degree: degree ? degree.trim() : 'MBBS',
      experience: experience ? String(experience).trim() : '1 Year',
      fee: Number(fee) || 500,
      available: true,
      image: image ? String(image).trim() : '',
      about: about ? String(about).trim() : '',
      slots: parsedSlots,
    })

    const populated = await Doctor.findById(doctor._id).populate('user', 'name email phone isBlocked')

    res.status(201).json({
      success: true,
      message: 'Doctor account and profile created successfully',
      data: populated,
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// PUT /api/admin/doctors/:id
export const updateDoctor = async (req, res) => {
  try {
    const { id } = req.params
    const { name, speciality, degree, experience, fee, about, slots, available, image, phone } = req.body

    const doctor = await Doctor.findById(id)
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor profile not found' })
    }

    if (name) doctor.name = name.trim()
    if (speciality) doctor.speciality = speciality.trim()
    if (degree) doctor.degree = degree.trim()
    if (experience) doctor.experience = String(experience).trim()
    if (fee !== undefined) doctor.fee = Number(fee)
    if (about !== undefined) doctor.about = about.trim()
    if (available !== undefined) doctor.available = Boolean(available)
    if (image !== undefined) doctor.image = image.trim()
    if (Array.isArray(slots) && slots.length > 0) doctor.slots = slots

    await doctor.save()

    // Sync user account name and phone
    if (name || phone) {
      await User.findByIdAndUpdate(doctor.user, {
        ...(name && { name: name.trim() }),
        ...(phone && { phone: String(phone).trim() }),
      })
    }

    const updated = await Doctor.findById(id).populate('user', 'name email phone isBlocked')
    res.json({
      success: true,
      message: 'Doctor updated successfully',
      data: updated,
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// PUT /api/admin/doctors/:id/status
export const toggleDoctorStatus = async (req, res) => {
  try {
    const { id } = req.params
    const doctor = await Doctor.findById(id)
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor not found' })
    }

    const user = await User.findById(doctor.user)
    if (user) {
      user.isBlocked = !user.isBlocked
      await user.save()
    }

    doctor.available = !user?.isBlocked
    await doctor.save()

    res.json({
      success: true,
      message: `Doctor ${user?.isBlocked ? 'deactivated' : 'activated'} successfully`,
      data: { isBlocked: user?.isBlocked, available: doctor.available },
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// GET /api/admin/appointments
export const getAppointments = async (req, res) => {
  try {
    const { status, date, doctorId, q } = req.query
    const filter = {}

    if (status && status !== 'all') {
      filter.status = status
    }

    if (date) {
      filter.date = date
    }

    if (doctorId && mongoose.isValidObjectId(doctorId)) {
      filter.doctor = doctorId
    }

    let appointments = await Appointment.find(filter)
      .populate('patient', 'name email phone')
      .populate('doctor', 'name speciality fee')
      .sort({ date: -1, slot: -1, createdAt: -1 })
      .lean()

    if (q && q.trim()) {
      const term = q.trim().toLowerCase()
      appointments = appointments.filter((apt) => {
        const patientName = apt.patient?.name?.toLowerCase() || ''
        const doctorName = apt.doctor?.name?.toLowerCase() || ''
        const reason = apt.reason?.toLowerCase() || ''
        return patientName.includes(term) || doctorName.includes(term) || reason.includes(term)
      })
    }

    res.json({
      success: true,
      count: appointments.length,
      data: appointments,
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// PUT /api/admin/appointments/:id/cancel
export const adminCancelAppointment = async (req, res) => {
  try {
    const { id } = req.params
    const { reason } = req.body

    const appointment = await Appointment.findById(id)
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' })
    }

    appointment.status = 'cancelled'
    appointment.cancelledAt = new Date()
    appointment.cancelReason = reason ? String(reason).trim() : 'Cancelled by administrator'

    await appointment.save()

    const updated = await Appointment.findById(id)
      .populate('patient', 'name email phone')
      .populate('doctor', 'name speciality fee')

    res.json({
      success: true,
      message: 'Appointment cancelled by admin',
      data: updated,
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// PUT /api/admin/appointments/:id/reschedule
export const adminRescheduleAppointment = async (req, res) => {
  try {
    const { id } = req.params
    const { date, slot } = req.body

    if (!date || !slot) {
      return res.status(400).json({ success: false, message: 'Date and slot are required' })
    }

    const appointment = await Appointment.findById(id)
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' })
    }

    // Check conflict
    const conflict = await Appointment.findOne({
      _id: { $ne: appointment._id },
      doctor: appointment.doctor,
      date,
      slot,
      status: { $nin: ['cancelled', 'rejected', 'doctor-unavailable'] },
    })

    if (conflict) {
      return res.status(409).json({ success: false, message: 'The requested slot is already booked.' })
    }

    appointment.rescheduledFrom = { date: appointment.date, slot: appointment.slot }
    appointment.date = date
    appointment.slot = slot
    appointment.status = 'confirmed'

    await appointment.save()

    const updated = await Appointment.findById(id)
      .populate('patient', 'name email phone')
      .populate('doctor', 'name speciality fee')

    res.json({
      success: true,
      message: 'Appointment rescheduled by admin',
      data: updated,
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// Speciality Management
// GET /api/admin/specialities
export const getAdminSpecialities = async (req, res) => {
  try {
    const count = await Speciality.countDocuments()
    if (count === 0) {
      const DEFAULT_SPECIALITIES = [
        { name: 'General physician', description: 'Primary healthcare and common medical conditions', icon: '🩺' },
        { name: 'Gynecologist', description: 'Women health, pregnancy, and reproductive medicine', icon: '⚕️' },
        { name: 'Dermatologist', description: 'Skin, hair, and nail health specialists', icon: '✨' },
        { name: 'Pediatricians', description: 'Infant, child, and adolescent medical care', icon: '👶' },
        { name: 'Neurologist', description: 'Brain, spinal cord, and nervous system disorders', icon: '🧠' },
        { name: 'Gastroenterologist', description: 'Digestive tract, liver, and stomach disorders', icon: '🥗' },
        { name: 'Cardiology', description: 'Heart and cardiovascular system care', icon: '❤️' },
        { name: 'Orthopaedics', description: 'Bones, joints, ligaments, and muscular conditions', icon: '🦴' },
      ]
      await Speciality.insertMany(DEFAULT_SPECIALITIES)
    }

    const specialities = await Speciality.find().sort({ name: 1 }).lean()

    // Add count of doctors in each speciality
    const enhanced = await Promise.all(
      specialities.map(async (spec) => {
        const doctorCount = await Doctor.countDocuments({
          speciality: { $regex: `^${spec.name}$`, $options: 'i' },
        })
        return { ...spec, doctorCount }
      })
    )

    res.json({
      success: true,
      count: enhanced.length,
      data: enhanced,
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// POST /api/admin/specialities
export const createSpeciality = async (req, res) => {
  try {
    const { name, description, icon } = req.body
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Speciality name is required' })
    }

    const existing = await Speciality.findOne({ name: { $regex: `^${name.trim()}$`, $options: 'i' } })
    if (existing) {
      return res.status(409).json({ success: false, message: 'Speciality already exists' })
    }

    const spec = await Speciality.create({
      name: name.trim(),
      description: description ? description.trim() : '',
      icon: icon ? icon.trim() : '🩺',
      isActive: true,
    })

    res.status(201).json({
      success: true,
      message: 'Speciality created successfully',
      data: spec,
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// PUT /api/admin/specialities/:id
export const updateSpeciality = async (req, res) => {
  try {
    const { id } = req.params
    const { name, description, icon, isActive } = req.body

    const spec = await Speciality.findById(id)
    if (!spec) {
      return res.status(404).json({ success: false, message: 'Speciality not found' })
    }

    if (name) spec.name = name.trim()
    if (description !== undefined) spec.description = description.trim()
    if (icon) spec.icon = icon.trim()
    if (isActive !== undefined) spec.isActive = Boolean(isActive)

    await spec.save()

    res.json({
      success: true,
      message: 'Speciality updated successfully',
      data: spec,
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// DELETE /api/admin/specialities/:id (Safe toggle or deletion)
export const deleteSpeciality = async (req, res) => {
  try {
    const { id } = req.params
    const spec = await Speciality.findById(id)
    if (!spec) {
      return res.status(404).json({ success: false, message: 'Speciality not found' })
    }

    // Check if doctors are assigned to this speciality
    const doctorsCount = await Doctor.countDocuments({
      speciality: { $regex: `^${spec.name}$`, $options: 'i' },
    })

    if (doctorsCount > 0) {
      // Reversibly deactivate rather than deleting
      spec.isActive = false
      await spec.save()
      return res.json({
        success: true,
        message: `Speciality has ${doctorsCount} active doctor(s) and was deactivated instead of deleted.`,
        data: spec,
      })
    }

    await Speciality.findByIdAndDelete(id)
    res.json({
      success: true,
      message: 'Speciality deleted successfully',
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// GET /api/admin/queue (Live Patient Queue & Operations)
export const getLiveQueue = async (req, res) => {
  try {
    const todayStr = new Date().toISOString().split('T')[0]
    const appointments = await Appointment.find({ date: todayStr })
      .populate('patient', 'name email phone age gender')
      .populate('doctor', 'name speciality fee')
      .sort({ slot: 1, createdAt: 1 })
      .lean()

    const summary = {
      totalToday: appointments.length,
      waiting: appointments.filter((a) => a.status === 'waiting').length,
      inConsultation: appointments.filter((a) => a.status === 'in-consultation').length,
      completed: appointments.filter((a) => a.status === 'completed').length,
      pending: appointments.filter((a) => a.status === 'pending').length,
      confirmed: appointments.filter((a) => a.status === 'confirmed').length,
      cancelled: appointments.filter((a) => a.status === 'cancelled').length,
    }

    res.json({
      success: true,
      date: todayStr,
      summary,
      queue: appointments,
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// GET /api/admin/analytics (Detailed Revenue & Operational Metrics)
export const getAdminAnalytics = async (req, res) => {
  try {
    // 1. Revenue by status
    const paymentStatusAgg = await Appointment.aggregate([
      {
        $group: {
          _id: '$payment.status',
          totalAmount: { $sum: '$payment.amount' },
          count: { $sum: 1 },
        },
      },
    ])

    // 2. Revenue by doctor
    const revenueByDoctorAgg = await Appointment.aggregate([
      { $match: { 'payment.status': 'paid' } },
      {
        $group: {
          _id: '$doctor',
          totalRevenue: { $sum: '$payment.amount' },
          paidAppointments: { $sum: 1 },
        },
      },
      {
        $lookup: {
          from: 'doctors',
          localField: '_id',
          foreignField: '_id',
          as: 'doctorInfo',
        },
      },
      { $unwind: '$doctorInfo' },
      {
        $project: {
          _id: 1,
          doctorName: '$doctorInfo.name',
          speciality: '$doctorInfo.speciality',
          totalRevenue: 1,
          paidAppointments: 1,
        },
      },
      { $sort: { totalRevenue: -1 } },
    ])

    // 3. Appointments by status
    const statusCounts = await Appointment.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ])

    // 4. Doctors on emergency leave
    const doctorsOnLeave = await Doctor.find({ available: false })
      .populate('user', 'name email phone')
      .lean()

    res.json({
      success: true,
      data: {
        paymentBreakdown: paymentStatusAgg,
        revenueByDoctor: revenueByDoctorAgg,
        statusCounts,
        doctorsOnLeave,
      },
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}


// OPD Reporting Module
// GET /api/admin/reports/opd
export const getOpdReports = async (req, res) => {
  try {
    const report = await buildOpdReportData(req.query)
    res.json({ success: true, data: report })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// GET /api/admin/reports/opd/download?format=csv|excel|pdf
export const downloadOpdReport = async (req, res) => {
  try {
    const { format = 'csv' } = req.query
    const report = await buildOpdReportData(req.query)
    const dateSlug = `${report.period.startDate}_to_${report.period.endDate}`

    if (format === 'csv') {
      const csv = exportReportToCSV(report)
      res.setHeader('Content-Type', 'text/csv')
      res.setHeader('Content-Disposition', `attachment; filename="OPD_Report_${dateSlug}.csv"`)
      return res.send(csv)
    }

    if (format === 'excel' || format === 'xlsx') {
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      res.setHeader('Content-Disposition', `attachment; filename="OPD_Report_${dateSlug}.xlsx"`)
      await exportReportToExcel(report, res)
      return
    }

    if (format === 'pdf') {
      res.setHeader('Content-Type', 'application/pdf')
      res.setHeader('Content-Disposition', `inline; filename="OPD_Report_${dateSlug}.pdf"`)
      await exportReportToPDF(report, res)
      return
    }

    res.status(400).json({ success: false, message: `Unsupported export format: ${format}` })
  } catch (err) {
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: err.message })
    }
  }
}

// DELETE /api/admin/doctors/:id (Safe deactivation protecting historical audit records)
export const deleteDoctor = async (req, res) => {
  try {
    const { id } = req.params
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid doctor ID format' })
    }

    const doctor = await Doctor.findById(id)
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor not found' })
    }

    // Cancel pending/confirmed future appointments
    await Appointment.updateMany(
      { doctor: id, status: { $in: ['pending', 'confirmed', 'waiting', 'in-consultation'] } },
      {
        $set: {
          status: 'cancelled',
          cancelledAt: new Date(),
          cancelReason: 'Doctor profile deactivated by clinic administration',
        },
      }
    )

    // Safe deactivation / soft deletion: prevents new bookings while preserving clinical history
    doctor.isDeleted = true
    doctor.available = false
    await doctor.save()

    if (doctor.user) {
      await User.findByIdAndUpdate(doctor.user, { isBlocked: true, isDeleted: true })
    }

    res.json({
      success: true,
      message: `Doctor Dr. ${doctor.name} deactivated successfully. Historical patient consultations and financial records preserved.`,
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// DELETE /api/admin/patients/:id (Safe patient deactivation with admin protection)
export const deletePatient = async (req, res) => {
  try {
    const { id } = req.params
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid patient ID format' })
    }

    const patient = await User.findById(id)
    if (!patient) {
      return res.status(404).json({ success: false, message: 'Patient not found' })
    }

    // Security guard: Strictly protect Super Admin and administrative accounts
    if (patient.role === 'admin' || patient.email === 'admin@opd.local') {
      return res.status(403).json({
        success: false,
        message: 'Security Policy: Super Admin and Administrative accounts cannot be deleted.',
      })
    }

    // Security guard: Prevent currently logged in admin from accidental self-deletion
    if (patient._id.toString() === req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Security Policy: You cannot delete your own logged-in admin account.',
      })
    }

    // Cancel open upcoming appointments for this patient
    await Appointment.updateMany(
      { patient: id, status: { $in: ['pending', 'confirmed', 'waiting', 'in-consultation'] } },
      {
        $set: {
          status: 'cancelled',
          cancelledAt: new Date(),
          cancelReason: 'Patient account deactivated by administrator',
        },
      }
    )

    // Soft delete to protect clinical prescriptions and payment history
    patient.isBlocked = true
    patient.isDeleted = true
    await patient.save()

    res.json({
      success: true,
      message: `Patient ${patient.name} deactivated successfully. Historical medical records preserved.`,
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// POST /api/admin/doctors/:id/image (Admin Multer upload for doctor)
export const uploadDoctorImageAdmin = async (req, res) => {
  try {
    const { id } = req.params
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No image file uploaded' })
    }

    const doctor = await Doctor.findById(id)
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor not found' })
    }

    const imagePath = `/uploads/doctors/${req.file.filename}`
    doctor.image = imagePath
    await doctor.save()

    const populated = await Doctor.findById(id).populate('user', 'name email phone isBlocked')

    res.json({
      success: true,
      message: 'Doctor profile photo uploaded successfully',
      data: { image: imagePath, doctor: populated },
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// ==========================================
// BILLING MANAGEMENT MODULE
// ==========================================

// GET /api/admin/billing/dashboard
export const getAdminBillingDashboard = async (req, res) => {
  try {
    const allBills = await Bill.find().lean()

    let totalBilledAmount = 0
    let totalCollectedAmount = 0
    let totalBalanceDue = 0
    let paidBillsCount = 0
    let partiallyPaidBillsCount = 0
    let pendingBillsCount = 0
    let cancelledBillsCount = 0

    const paymentMethodBreakdown = {
      cash: 0,
      upi: 0,
      card: 0,
      online: 0,
    }

    allBills.forEach((b) => {
      totalBilledAmount += b.finalAmount || 0
      totalCollectedAmount += b.amountPaid || 0
      totalBalanceDue += b.balanceDue || 0

      if (b.paymentStatus === 'paid') paidBillsCount++
      else if (b.paymentStatus === 'partially-paid') partiallyPaidBillsCount++
      else if (b.paymentStatus === 'cancelled') cancelledBillsCount++
      else pendingBillsCount++

      const mode = (b.paymentMethod || 'cash').toLowerCase()
      if (paymentMethodBreakdown[mode] !== undefined) {
        paymentMethodBreakdown[mode] += b.amountPaid || 0
      }
    })

    // Also include any appointments with legacy direct payments without separate Bill
    const directPayments = await Appointment.find({
      bill: { $exists: false },
      'payment.status': 'paid',
    }).select('payment').lean()

    directPayments.forEach((apt) => {
      const amt = apt.payment?.amount || 0
      totalBilledAmount += amt
      totalCollectedAmount += amt
      paidBillsCount++
      const mode = (apt.payment?.mode || 'cash').toLowerCase()
      if (paymentMethodBreakdown[mode] !== undefined) {
        paymentMethodBreakdown[mode] += amt
      }
    })

    res.json({
      success: true,
      data: {
        totalBilledAmount: Math.round(totalBilledAmount * 100) / 100,
        totalCollectedAmount: Math.round(totalCollectedAmount * 100) / 100,
        totalBalanceDue: Math.round(totalBalanceDue * 100) / 100,
        totalBillsCount: allBills.length + directPayments.length,
        paidBillsCount,
        partiallyPaidBillsCount,
        pendingBillsCount,
        cancelledBillsCount,
        paymentMethodBreakdown,
      },
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// GET /api/admin/billing/bills
export const getAdminBills = async (req, res) => {
  try {
    const { status, paymentMethod, doctor, search, startDate, endDate, page = 1, limit = 50 } = req.query
    const query = {}

    if (status && status !== 'all') {
      query.paymentStatus = status
    }

    if (paymentMethod && paymentMethod !== 'all') {
      query.paymentMethod = paymentMethod
    }

    if (doctor && doctor !== 'all' && mongoose.Types.ObjectId.isValid(doctor)) {
      query.doctor = doctor
    }

    if (startDate && endDate) {
      query.createdAt = {
        $gte: new Date(`${startDate}T00:00:00.000Z`),
        $lte: new Date(`${endDate}T23:59:59.999Z`),
      }
    }

    let bills = await Bill.find(query)
      .populate('patient', 'name email phone patientId age gender')
      .populate('doctor', 'name speciality fee degree')
      .populate('appointment')
      .sort({ createdAt: -1 })
      .lean()

    if (search && search.trim()) {
      const q = search.trim().toLowerCase()
      bills = bills.filter((b) => {
        return (
          b.invoiceNumber.toLowerCase().includes(q) ||
          (b.paymentId && b.paymentId.toLowerCase().includes(q)) ||
          (b.visitId && b.visitId.toLowerCase().includes(q)) ||
          (b.patient?.name && b.patient.name.toLowerCase().includes(q)) ||
          (b.patient?.patientId && b.patient.patientId.toLowerCase().includes(q)) ||
          (b.patient?.phone && b.patient.phone.includes(q)) ||
          (b.doctor?.name && b.doctor.name.toLowerCase().includes(q))
        )
      })
    }

    const totalCount = bills.length
    const pageNum = parseInt(page, 10) || 1
    const limitNum = parseInt(limit, 10) || 50
    const paginated = bills.slice((pageNum - 1) * limitNum, pageNum * limitNum)

    res.json({
      success: true,
      data: {
        bills: paginated,
        total: totalCount,
        page: pageNum,
        totalPages: Math.ceil(totalCount / limitNum) || 1,
      },
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// GET /api/admin/billing/bills/:id
export const getAdminBillDetails = async (req, res) => {
  try {
    const { id } = req.params
    const bill = await Bill.findById(id)
      .populate('patient', 'name email phone patientId age gender address dateOfBirth')
      .populate('doctor', 'name speciality fee degree experience')
      .populate('appointment')

    if (!bill) {
      return res.status(404).json({ success: false, message: 'Bill record not found' })
    }

    res.json({ success: true, data: bill })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// GET /api/admin/billing/bills/:id/pdf
export const downloadAdminBillPDF = async (req, res) => {
  try {
    const { id } = req.params
    const bill = await Bill.findById(id)
      .populate('patient', 'name email phone patientId age gender address')
      .populate('doctor', 'name speciality fee degree experience')
      .populate('appointment')

    if (!bill) {
      return res.status(404).json({ success: false, message: 'Bill record not found' })
    }

    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `attachment; filename=Bill-${bill.invoiceNumber}.pdf`)

    await generateReceiptPDF(bill, res)
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

// PUT /api/admin/billing/bills/:id/pay
export const recordAdminBillPayment = async (req, res) => {
  try {
    const { id } = req.params
    const { amount, paymentMethod = 'cash', transactionReference = '', notes = '' } = req.body

    const bill = await Bill.findById(id)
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
      receivedBy: 'Hospital Admin Accounts',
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
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}
