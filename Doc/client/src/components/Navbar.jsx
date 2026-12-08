import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import toast from 'react-hot-toast'

export default function Navbar() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [userDropdownOpen, setUserDropdownOpen] = useState(false)

  const handleLogout = () => {
    logout()
    setUserDropdownOpen(false)
    toast.success('Logged out successfully!')
    navigate('/')
  }

  const navLinks = [
    { to: '/', label: 'Home' },
    { to: '/doctors', label: 'Find Doctors' },
    { to: '/about', label: 'About Us' },
    { to: '/contact', label: 'Contact & Support' },
  ]

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-gray-100 shadow-xs">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-18 items-center justify-between gap-4">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center gap-3 group">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-tr from-[#5f6fff] to-[#4b58dd] text-white shadow-md shadow-primary/20 group-hover:scale-105 transition-transform">
              <span className="text-xl font-black">✚</span>
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-gray-900 group-hover:text-primary transition-colors">
                OPD Care
              </span>
              <span className="hidden sm:block text-[10px] font-medium uppercase tracking-wider text-primary">
                Online Outpatient Dept
              </span>
            </div>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) =>
                  `transition-colors duration-200 py-1 ${
                    isActive
                      ? 'text-primary font-semibold border-b-2 border-primary'
                      : 'text-gray-600 hover:text-primary'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}

            {user && (
              <NavLink
                to="/my-appointments"
                className={({ isActive }) =>
                  `transition-colors duration-200 py-1 ${
                    isActive
                      ? 'text-primary font-semibold border-b-2 border-primary'
                      : 'text-gray-600 hover:text-primary'
                  }`
                }
              >
                My Appointments
              </NavLink>
            )}
          </nav>

          {/* Right Action buttons */}
          <div className="hidden md:flex items-center gap-3">
            {/* Cross Portal Access Dropdown / Links */}
            <div className="flex items-center gap-1.5 mr-2 bg-gray-50 p-1 rounded-xl border border-gray-200/60 text-xs">
              <a
                href="/doctor/login"
                className="px-2.5 py-1 text-gray-600 hover:text-primary font-medium rounded-lg hover:bg-white transition"
                title="Go to Doctor Portal"
              >
                Doctor Portal
              </a>
              <span className="text-gray-300">|</span>
              <a
                href="/admin/login"
                className="px-2.5 py-1 text-gray-600 hover:text-primary font-medium rounded-lg hover:bg-white transition"
                title="Go to Admin Portal"
              >
                Admin
              </a>
            </div>

            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center gap-2.5 rounded-full bg-gray-50 border border-gray-200 px-3.5 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100 transition cursor-pointer"
                >
                  <div className="h-7 w-7 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
                    {(user.name || user.email || 'P')[0].toUpperCase()}
                  </div>
                  <span className="max-w-[120px] truncate">{user.name || 'Patient'}</span>
                  <span className="text-xs text-gray-400">▾</span>
                </button>

                {userDropdownOpen && (
                  <div
                    className="absolute right-0 mt-2 w-56 rounded-2xl bg-white p-2 shadow-xl border border-gray-100 text-sm z-50 animate-in fade-in slide-in-from-top-2 duration-150"
                    onMouseLeave={() => setUserDropdownOpen(false)}
                  >
                    <div className="px-3 py-2 border-b border-gray-100">
                      <p className="font-semibold text-gray-900 truncate">{user.name}</p>
                      <p className="text-xs text-gray-500 truncate">{user.email}</p>
                    </div>

                    <Link
                      to="/my-appointments"
                      onClick={() => setUserDropdownOpen(false)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-gray-700 hover:bg-gray-50 hover:text-primary transition"
                    >
                      <span>📅</span> My Appointments
                    </Link>

                    <Link
                      to="/profile"
                      onClick={() => setUserDropdownOpen(false)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-gray-700 hover:bg-gray-50 hover:text-primary transition"
                    >
                      <span>👤</span> Profile Settings
                    </Link>

                    <div className="border-t border-gray-100 my-1" />

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                    >
                      <span>🚪</span> Logout
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                <Link
                  to="/login"
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-gray-700 hover:text-primary transition"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="rounded-xl bg-[#5f6fff] px-5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-[#4b58dd] transition shadow-primary/20"
                >
                  Create Account
                </Link>
              </div>
            )}
          </div>

          {/* Mobile hamburger button */}
          <div className="flex md:hidden items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-xl text-gray-600 hover:bg-gray-100"
              aria-label="Toggle menu"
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
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-gray-100 bg-white px-4 pt-3 pb-6 space-y-3">
          <div className="space-y-1">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setMobileMenuOpen(false)}
                className="block rounded-lg px-3 py-2 text-base font-medium text-gray-700 hover:bg-gray-50 hover:text-primary"
              >
                {link.label}
              </Link>
            ))}

            {user && (
              <>
                <Link
                  to="/my-appointments"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block rounded-lg px-3 py-2 text-base font-medium text-gray-700 hover:bg-gray-50 hover:text-primary"
                >
                  My Appointments
                </Link>
                <Link
                  to="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block rounded-lg px-3 py-2 text-base font-medium text-gray-700 hover:bg-gray-50 hover:text-primary"
                >
                  Profile Settings
                </Link>
              </>
            )}
          </div>

          <div className="pt-3 border-t border-gray-100 space-y-2">
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false)
                  handleLogout()
                }}
                className="w-full rounded-xl bg-rose-50 py-2.5 text-center text-sm font-semibold text-rose-600"
              >
                Logout ({user.name})
              </button>
            ) : (
              <div className="flex flex-col gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full rounded-xl border border-gray-200 py-2.5 text-center text-sm font-semibold text-gray-700"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full rounded-xl bg-[#5f6fff] py-2.5 text-center text-sm font-semibold text-white"
                >
                  Create Account
                </Link>
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <a
                href="/doctor/login"
                className="flex-1 text-center py-2 text-xs font-medium text-gray-600 bg-gray-50 rounded-lg"
              >
                Doctor Portal
              </a>
              <a
                href="/admin/login"
                className="flex-1 text-center py-2 text-xs font-medium text-gray-600 bg-gray-50 rounded-lg"
              >
                Admin Portal
              </a>
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
