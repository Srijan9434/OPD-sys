import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import api from '../../api/axios'
import { useAuth } from '../../context/AuthContext'

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.email || !form.password) return toast.error('Please enter email and password')

    setLoading(true)
    try {
      const { data } = await api.post('/auth/login', form)
      if (data.success && data.data?.user && data.data?.token) {
        if (data.data.user.role !== 'user') {
          return toast.error(
            `Access restricted: Account role "${data.data.user.role}" cannot access the patient portal. Please use the ${
              data.data.user.role === 'doctor' ? 'Doctor Portal' : 'Admin Portal'
            }.`
          )
        }
        login(data.data.user, data.data.token)
        toast.success(`Welcome back, ${data.data.user.name}!`)
        navigate('/my-appointments')
      } else {
        toast.error(data.message || 'Login failed')
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Invalid email or password')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="py-16 max-w-md mx-auto">
      <div className="rounded-3xl border border-gray-100 bg-white p-8 sm:p-10 shadow-xl shadow-gray-100 space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary font-black text-2xl">
            ✚
          </div>
          <h2 className="text-2xl font-black text-gray-900 tracking-tight">Patient Login</h2>
          <p className="text-xs text-gray-500">
            Sign in to manage consultations and download prescriptions.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-700">Email Address</label>
            <input
              type="email"
              name="email"
              required
              placeholder="patient@example.com"
              value={form.email}
              onChange={handleChange}
              className="w-full rounded-xl border border-gray-200 p-3 text-xs sm:text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-700">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                required
                placeholder="••••••••"
                value={form.password}
                onChange={handleChange}
                className="w-full rounded-xl border border-gray-200 p-3 pr-10 text-xs sm:text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400 hover:text-gray-600"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#5f6fff] py-3 text-xs font-bold text-white shadow-md shadow-primary/20 hover:bg-[#4b58dd] transition cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Authenticating...' : 'Sign In as Patient'}
          </button>
        </form>

        <div className="pt-2 text-center text-xs text-gray-500 border-t border-gray-100">
          New patient?{' '}
          <Link to="/register" className="font-bold text-primary hover:underline">
            Create an Account
          </Link>
        </div>

        <div className="pt-1 flex justify-center gap-4 text-[11px] text-gray-400">
          <a href="/doctor/login" className="hover:text-primary transition">Doctor Login →</a>
          <span>•</span>
          <a href="/admin/login" className="hover:text-primary transition">Admin Login →</a>
        </div>
      </div>
    </div>
  )
}
