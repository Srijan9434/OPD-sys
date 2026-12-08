import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

const api = axios.create({
  baseURL: API_BASE_URL,
})

// Attach Bearer token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Handle responses and expired tokens
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      if (
        window.location.pathname.startsWith('/my-appointments') ||
        window.location.pathname.startsWith('/profile')
      ) {
        window.location.href = '/login'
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

export const downloadPrescriptionPDF = async (appointmentId) => {
  const res = await api.get(`/appointments/${appointmentId}/prescription/pdf`, {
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
}

export const downloadReceiptPDF = async (appointmentId) => {
  const res = await api.get(`/appointments/${appointmentId}/receipt/pdf`, {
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
}

export default api
