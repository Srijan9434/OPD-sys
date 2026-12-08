import React, { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'

export default function DoctorNavbar() {
  const navigate = useNavigate()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const doctorUser = JSON.parse(localStorage.getItem('user') || '{}')

  const navItems = [
    { label: 'Dashboard', path: '/doctor/dashboard' },
    { label: 'Appointments', path: '/doctor/appointments' },
    { label: 'Walk-in OPD', path: '/doctor/walk-in' },
    { label: 'Patient History', path: '/doctor/patient-history' },
    { label: 'OPD Billing', path: '/doctor/billing' },
    { label: 'Schedule', path: '/doctor/availability' },
    { label: 'Profile', path: '/doctor/profile' },
  ]

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    toast.success('Logged out of Doctor Portal')
    navigate('/login')
  }

  // Host-aware patient portal link
  const host = typeof window !== 'undefined' ? window.location.hostname : 'localhost'
  const patientPortalUrl = `http://${host}:5173/`

  return (
    <header className="border-b border-gray-100 py-3.5 mb-6 bg-white sticky top-0 z-30 shadow-xs">
      <div className="flex items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <NavLink to="/doctor/dashboard" className="flex items-center gap-2 group">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-600 text-white font-bold text-base shadow-sm shadow-indigo-200">
              🩺
            </div>
            <span className="text-xl font-black text-gray-900 tracking-tight">
              Doc<span className="text-indigo-600">Panel</span>
            </span>
          </NavLink>
          <span className="hidden md:inline-block text-[11px] bg-indigo-50 text-indigo-700 border border-indigo-200 px-2.5 py-0.5 rounded-full font-bold">
            Doctor Suite
          </span>
        </div>

        {/* Desktop Navigation Links */}
        <nav className="hidden lg:flex items-center gap-5 text-xs font-bold uppercase tracking-wider">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                isActive
                  ? 'text-indigo-600 border-b-2 border-indigo-600 pb-1 font-extrabold'
                  : 'text-gray-500 hover:text-gray-900 transition-colors pb-1 border-b-2 border-transparent'
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Right Action Bar */}
        <div className="flex items-center gap-3">
          <a
            href={patientPortalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-block text-xs font-semibold text-gray-400 hover:text-indigo-600 mr-1 transition-colors"
            title="Visit Patient Portal"
          >
            Patient Portal ↗
          </a>

          <div className="text-right hidden sm:block">
            <p className="text-xs font-bold text-gray-900 leading-tight">{doctorUser.name || 'Doctor'}</p>
            <p className="text-[10px] text-gray-400 uppercase font-semibold">Attending Specialist</p>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="text-xs font-bold px-3 py-1.5 border border-rose-200 text-rose-600 rounded-xl hover:bg-rose-50 transition cursor-pointer"
          >
            Logout
          </button>

          {/* Mobile hamburger button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-1.5 rounded-lg text-gray-600 hover:bg-gray-100"
            aria-label="Toggle navigation"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {mobileMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <nav className="lg:hidden mt-3 pt-3 border-t border-gray-100 flex flex-col gap-2">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `px-3 py-2 rounded-lg text-xs font-bold uppercase tracking-wider ${
                  isActive ? 'bg-indigo-50 text-indigo-600' : 'text-gray-600 hover:bg-gray-50'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      )}
    </header>
  )
}
