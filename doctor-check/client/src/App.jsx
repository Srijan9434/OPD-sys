import { Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import toast from 'react-hot-toast'

import DoctorLogin from './pages/doctor/DoctorLogin'
import DoctorDashboard from './pages/doctor/DoctorDashboard'
import DoctorAppointments from './pages/doctor/DoctorAppointments'
import DoctorAvailability from './pages/doctor/DoctorAvailability'
import DoctorProfile from './pages/doctor/DoctorProfile'
import WalkInRegistration from './pages/doctor/WalkInRegistration'
import PatientHistory from './pages/doctor/PatientHistory'
import DoctorBilling from './pages/doctor/DoctorBilling'

// Protect routes so only authenticated doctors can access them.
function ProtectedDoctorRoute({ children }) {
  const token = localStorage.getItem('token')
  let user = null

  try {
    user = JSON.parse(localStorage.getItem('user') || 'null')
  } catch {
    user = null
  }

  if (!token || !user) {
    return <Navigate to="/login" replace />
  }

  if (user.role !== 'doctor') {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    toast.error('Access restricted to doctors only. Please log in with a doctor account.')
    return <Navigate to="/login" replace />
  }

  return children
}

export default function App() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 font-sans text-gray-900">
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            borderRadius: '16px',
            background: '#1e293b',
            color: '#fff',
            fontSize: '13px',
          },
        }}
      />

      <Routes>
        {/* Login */}
        <Route path="/login" element={<DoctorLogin />} />
        <Route path="/doctor/login" element={<Navigate to="/login" replace />} />

        {/* Default route */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />

        {/* Dashboard */}
        <Route
          path="/dashboard"
          element={
            <ProtectedDoctorRoute>
              <DoctorDashboard />
            </ProtectedDoctorRoute>
          }
        />
        <Route
          path="/doctor/dashboard"
          element={
            <ProtectedDoctorRoute>
              <DoctorDashboard />
            </ProtectedDoctorRoute>
          }
        />

        {/* Appointments */}
        <Route
          path="/appointments"
          element={
            <ProtectedDoctorRoute>
              <DoctorAppointments />
            </ProtectedDoctorRoute>
          }
        />
        <Route
          path="/doctor/appointments"
          element={
            <ProtectedDoctorRoute>
              <DoctorAppointments />
            </ProtectedDoctorRoute>
          }
        />

        {/* Walk-in OPD Registration */}
        <Route
          path="/walk-in"
          element={
            <ProtectedDoctorRoute>
              <WalkInRegistration />
            </ProtectedDoctorRoute>
          }
        />
        <Route
          path="/doctor/walk-in"
          element={
            <ProtectedDoctorRoute>
              <WalkInRegistration />
            </ProtectedDoctorRoute>
          }
        />

        {/* Patient History Module */}
        <Route
          path="/patient-history"
          element={
            <ProtectedDoctorRoute>
              <PatientHistory />
            </ProtectedDoctorRoute>
          }
        />
        <Route
          path="/doctor/patient-history"
          element={
            <ProtectedDoctorRoute>
              <PatientHistory />
            </ProtectedDoctorRoute>
          }
        />

        {/* OPD Billing Module */}
        <Route
          path="/billing"
          element={
            <ProtectedDoctorRoute>
              <DoctorBilling />
            </ProtectedDoctorRoute>
          }
        />
        <Route
          path="/doctor/billing"
          element={
            <ProtectedDoctorRoute>
              <DoctorBilling />
            </ProtectedDoctorRoute>
          }
        />

        {/* Availability */}
        <Route
          path="/availability"
          element={
            <ProtectedDoctorRoute>
              <DoctorAvailability />
            </ProtectedDoctorRoute>
          }
        />
        <Route
          path="/doctor/availability"
          element={
            <ProtectedDoctorRoute>
              <DoctorAvailability />
            </ProtectedDoctorRoute>
          }
        />

        {/* Profile */}
        <Route
          path="/profile"
          element={
            <ProtectedDoctorRoute>
              <DoctorProfile />
            </ProtectedDoctorRoute>
          }
        />
        <Route
          path="/doctor/profile"
          element={
            <ProtectedDoctorRoute>
              <DoctorProfile />
            </ProtectedDoctorRoute>
          }
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </div>
  )
}
