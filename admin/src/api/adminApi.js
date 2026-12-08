import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

export const adminApi = axios.create({
  baseURL: API_BASE_URL,
})

// Attach stored JWT to requests
adminApi.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('adminToken')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Intercept 401s and session expiration
adminApi.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('adminToken')
      localStorage.removeItem('adminUser')
      const currentPath = window.location.pathname
      const loginPath = currentPath.startsWith('/admin') ? '/admin/login' : '/login'
      if (!currentPath.endsWith('/login')) {
        window.location.href = loginPath
      }
    }
    return Promise.reject(error)
  }
)

// Helper to resolve full image URLs from backend
export const getFullImageUrl = (imagePath) => {
  if (!imagePath) return null
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
    return imagePath
  }
  const origin = API_BASE_URL.replace(/\/api\/?$/, '')
  return `${origin}${imagePath.startsWith('/') ? '' : '/'}${imagePath}`
}

// Download PDF Prescription
export const downloadPrescriptionPDF = async (appointmentId) => {
  const res = await adminApi.get(`/appointments/${appointmentId}/prescription/pdf`, {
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

// Download Official Bill / Payment Receipt PDF
export const downloadReceiptPDF = async (appointmentId) => {
  const res = await adminApi.get(`/appointments/${appointmentId}/receipt/pdf`, {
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

// Download OPD Reports (PDF / Excel / CSV)
export const downloadOpdReport = async (params = {}, format = 'csv') => {
  const mimeTypes = {
    csv: 'text/csv',
    excel: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    pdf: 'application/pdf',
  }

  const res = await adminApi.get('/admin/reports/opd/download', {
    params: { ...params, format },
    responseType: 'blob',
  })

  const extension = format === 'excel' ? 'xlsx' : format
  const mimeType = mimeTypes[format] || 'application/octet-stream'
  const blob = new Blob([res.data], { type: mimeType })
  const downloadUrl = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = downloadUrl
  link.download = `OPD_Report_${params.filter || 'custom'}_${new Date().toISOString().split('T')[0]}.${extension}`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.URL.revokeObjectURL(downloadUrl)
}

// Billing Management API calls
export const getBillingDashboard = () => adminApi.get('/admin/billing/dashboard')
export const getBills = (params) => adminApi.get('/admin/billing/bills', { params })
export const getBillDetails = (id) => adminApi.get(`/admin/billing/bills/${id}`)
export const recordBillPayment = (id, data) => adminApi.put(`/admin/billing/bills/${id}/pay`, data)
export const downloadAdminBillPDF = async (billId, invoiceNumber = 'Invoice') => {
  const res = await adminApi.get(`/admin/billing/bills/${billId}/pdf`, {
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
}

export default adminApi
