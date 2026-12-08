import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

const API = axios.create({
  baseURL: API_BASE_URL,
})

// Attach the authentication token to API requests.
API.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Handle API responses and expired authentication sessions.
API.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')

      const currentPath = window.location.pathname
      if (!currentPath.endsWith('/login')) {
        window.location.href = '/doctor/login'
      }
    }
    return Promise.reject(error)
  }
)

export const getFullImageUrl = (imagePath) => {
  if (!imagePath) return null
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
    return imagePath
  }
  const origin = API_BASE_URL.replace(/\/api\/?$/, '')
  return `${origin}${imagePath.startsWith('/') ? '' : '/'}${imagePath}`
}

export const doctorApi = {
  // Authentication
  login: (credentials) => API.post('/auth/login', credentials),
  getMe: () => API.get('/auth/me'),

  // Doctor dashboard
  getDashboard: () => API.get('/doctor/dashboard'),

  // Profile management & photo upload
  getProfile: () => API.get('/doctor/profile'),
  updateProfile: (data) => API.put('/doctor/profile', data),
  uploadImage: (formData) =>
    API.post('/doctor/profile/image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),

  // Appointments & Queue
  getAppointments: (params) => API.get('/doctor/appointments', { params }),

  updateStatus: (id, status, cancelReason) =>
    API.put(`/doctor/appointments/${id}/status`, {
      status,
      cancelReason,
    }),

  // Prescriptions & Consultations
  savePrescription: (id, data) =>
    API.post(`/doctor/appointments/${id}/prescription`, data),

  markPaymentPaid: (id) =>
    API.put(`/doctor/appointments/${id}/payment`),

  // Walk-in Registration & Patient Search
  searchPatients: (q) =>
    API.get('/doctor/patients/search', { params: { q } }),

  registerWalkIn: (data) =>
    API.post('/doctor/walk-in', data),

  // Comprehensive Patient History
  getPatientHistory: (patientId) =>
    API.get(`/doctor/patients/${patientId}/history`),

  // Multi-item OPD Billing & Payments
  getBills: (params) =>
    API.get('/doctor/bills', { params }),

  createBill: (data) =>
    API.post('/doctor/bills', data),

  recordBillPayment: (id, data) =>
    API.put(`/doctor/bills/${id}/pay`, data),

  downloadBillPDF: async (billId, invoiceNumber = 'Invoice') => {
    const res = await API.get(`/doctor/bills/${billId}/pdf`, {
      responseType: 'blob',
    })
    const blob = new Blob([res.data], { type: 'application/pdf' })
    const downloadUrl = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = downloadUrl
    link.download = `Bill-${invoiceNumber}.pdf`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(downloadUrl)
  },

  // Availability & Schedule Management
  updateAvailability: (data) =>
    API.put('/doctor/availability', data),

  updateSchedule: (data) =>
    API.put('/doctor/schedule', data),

  updateDelay: (data) =>
    API.put('/doctor/delay', data),

  togglePause: (data) =>
    API.put('/doctor/pause', data),

  // Emergency leave
  emergencyLeave: (data) =>
    API.post('/doctor/emergency-leave', data),

  // Prescription PDF download
  downloadPrescriptionPDF: async (appointmentId) => {
    const res = await API.get(`/appointments/${appointmentId}/prescription/pdf`, {
      responseType: 'blob',
    })
    const blob = new Blob([res.data], { type: 'application/pdf' })
    const downloadUrl = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = downloadUrl
    link.download = `Prescription-${appointmentId}.pdf`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(downloadUrl)
  },

  // Payment Receipt / Bill PDF download
  downloadReceiptPDF: async (appointmentId) => {
    const res = await API.get(`/appointments/${appointmentId}/receipt/pdf`, {
      responseType: 'blob',
    })
    const blob = new Blob([res.data], { type: 'application/pdf' })
    const downloadUrl = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = downloadUrl
    link.download = `Receipt-${appointmentId}.pdf`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(downloadUrl)
  },
}

export default API
