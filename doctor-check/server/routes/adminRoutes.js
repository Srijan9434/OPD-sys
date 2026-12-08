import { Router } from 'express'
import { protect, authorize } from '../middleware/auth.js'
import { handleDoctorUpload } from '../middleware/upload.js'
import {
  getAdminDashboard,
  getAdminAnalytics,
  getLiveQueue,
  getOpdReports,
  downloadOpdReport,
  getPatients,
  getPatientDetails,
  createPatient,
  togglePatientStatus,
  deletePatient,
  getDoctors,
  createDoctor,
  updateDoctor,
  toggleDoctorStatus,
  deleteDoctor,
  uploadDoctorImageAdmin,
  getAppointments,
  adminCancelAppointment,
  adminRescheduleAppointment,
  getAdminSpecialities,
  createSpeciality,
  updateSpeciality,
  deleteSpeciality,
  getAdminBillingDashboard,
  getAdminBills,
  getAdminBillDetails,
  downloadAdminBillPDF,
  recordAdminBillPayment,
} from '../controllers/adminController.js'

const router = Router()

// Strict admin authorization: all endpoints require a valid JWT and role === 'admin'
router.use(protect, authorize('admin'))

// Overview & Operations
router.get('/dashboard', getAdminDashboard)
router.get('/analytics', getAdminAnalytics)
router.get('/queue', getLiveQueue)

// OPD Comprehensive Reports & Exports
router.get('/reports/opd', getOpdReports)
router.get('/reports/opd/download', downloadOpdReport)

// Billing Management Module
router.get('/billing/dashboard', getAdminBillingDashboard)
router.get('/billing/bills', getAdminBills)
router.get('/billing/bills/:id', getAdminBillDetails)
router.get('/billing/bills/:id/pdf', downloadAdminBillPDF)
router.put('/billing/bills/:id/pay', recordAdminBillPayment)

// Patients
router.get('/patients', getPatients)
router.post('/patients', createPatient)
router.get('/patients/:id', getPatientDetails)
router.put('/patients/:id/status', togglePatientStatus)
router.delete('/patients/:id', deletePatient)

// Doctors
router.get('/doctors', getDoctors)
router.post('/doctors', createDoctor)
router.put('/doctors/:id', updateDoctor)
router.put('/doctors/:id/status', toggleDoctorStatus)
router.delete('/doctors/:id', deleteDoctor)
router.post('/doctors/:id/image', handleDoctorUpload('image'), uploadDoctorImageAdmin)

// Appointments
router.get('/appointments', getAppointments)
router.put('/appointments/:id/cancel', adminCancelAppointment)
router.put('/appointments/:id/reschedule', adminRescheduleAppointment)

// Specialities
router.get('/specialities', getAdminSpecialities)
router.post('/specialities', createSpeciality)
router.put('/specialities/:id', updateSpeciality)
router.delete('/specialities/:id', deleteSpeciality)

export default router
