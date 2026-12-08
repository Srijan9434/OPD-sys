import express from 'express'
import { protect, authorize } from '../middleware/auth.js'
import { handleDoctorUpload } from '../middleware/upload.js'
import {
  getDoctorDashboard,
  getDoctorAppointments,
  updateAppointmentStatus,
  addPrescription,
  markPaymentPaid,
  updateAvailability,
  updateSchedule,
  updateDelay,
  togglePause,
  searchPatients,
  registerWalkIn,
  getPatientHistory,
  createBill,
  recordBillPayment,
  getDoctorBills,
  downloadDoctorBillPDF,
  triggerEmergencyLeave,
  getDoctorProfile,
  updateDoctorProfile,
  uploadDoctorImage,
} from '../controllers/doctorController.js'

const router = express.Router()

// All routes require doctor role authorization
router.use(protect, authorize('doctor'))

// Dashboard & Appointment Queue
router.get('/dashboard', getDoctorDashboard)
router.get('/appointments', getDoctorAppointments)
router.put('/appointments/:id/status', updateAppointmentStatus)
router.post('/appointments/:id/prescription', addPrescription)
router.put('/appointments/:id/payment', markPaymentPaid)

// Walk-in Registration & Patient History
router.get('/patients/search', searchPatients)
router.post('/walk-in', registerWalkIn)
router.get('/patients/:patientId/history', getPatientHistory)

// Multi-Item OPD Billing & Payments
router.get('/bills', getDoctorBills)
router.post('/bills', createBill)
router.put('/bills/:id/pay', recordBillPayment)
router.get('/bills/:id/pdf', downloadDoctorBillPDF)

// Flexible OPD Timings & Delay Management
router.put('/availability', updateAvailability)
router.put('/schedule', updateSchedule)
router.put('/delay', updateDelay)
router.put('/pause', togglePause)
router.post('/emergency-leave', triggerEmergencyLeave)

// Profile and profile picture upload
router.get('/profile', getDoctorProfile)
router.put('/profile', updateDoctorProfile)
router.post('/profile/image', handleDoctorUpload('image'), uploadDoctorImage)

export default router
