import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import api from '../../api/axios'
import { useAuth } from '../../context/AuthContext'

export default function Register() {
  const navigate = useNavigate()
  const { login } = useAuth()

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    age: '',
    gender: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!formData.name.trim() || !formData.email.trim() || !formData.password) {
      return toast.error('Name, email and password are required.')
    }

    if (formData.password.length < 6) {
      return toast.error('Password must be at least 6 characters.')
    }

    setLoading(true)
    try {
      const res = await api.post('/auth/register', {
        name: formData.name.trim(),
        email: formData.email.trim(),
        password: formData.password,
        phone: formData.phone.trim(),
        age: formData.age ? Number(formData.age) : undefined,
        gender: formData.gender,
      })

      if (res.data.success && res.data.data?.user && res.data.data?.token) {
        login(res.data.data.user, res.data.data.token)
        toast.success('Patient account created successfully!')
        navigate('/my-appointments')
      } else {
        toast.error(res.data.message || 'Registration failed')
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create patient account')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="py-12 max-w-lg mx-auto">
      <div className="rounded-3xl border border-gray-100 bg-white p-8 sm:p-10 shadow-xl shadow-gray-100 space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary font-black text-2xl">
            ✚
          </div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">Create Patient Account</h1>
          <p className="text-xs text-gray-500">
            Sign up to book appointments, consult specialists, and receive prescriptions.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-700">Full Name *</label>
            <input
              type="text"
              name="name"
              required
              placeholder="e.g. Rahul Sharma"
              value={formData.name}
              onChange={handleChange}
              className="w-full rounded-xl border border-gray-200 p-2.5 text-xs sm:text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-700">Email Address *</label>
            <input
              type="email"
              name="email"
              required
              placeholder="patient@example.com"
              value={formData.email}
              onChange={handleChange}
              className="w-full rounded-xl border border-gray-200 p-2.5 text-xs sm:text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-700">Password * (Min 6 chars)</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                required
                minLength={6}
                placeholder="••••••••"
                value={formData.password}
                onChange={handleChange}
                className="w-full rounded-xl border border-gray-200 p-2.5 pr-10 text-xs sm:text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-700">Phone Number</label>
              <input
                type="tel"
                name="phone"
                placeholder="+91 98765 43210"
                value={formData.phone}
                onChange={handleChange}
                className="w-full rounded-xl border border-gray-200 p-2.5 text-xs sm:text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-700">Age</label>
              <input
                type="number"
                min="1"
                max="120"
                name="age"
                placeholder="e.g. 30"
                value={formData.age}
                onChange={handleChange}
                className="w-full rounded-xl border border-gray-200 p-2.5 text-xs sm:text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-700">Gender</label>
            <select
              name="gender"
              value={formData.gender}
              onChange={handleChange}
              className="w-full rounded-xl border border-gray-200 p-2.5 text-xs sm:text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="">Select Gender</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#5f6fff] py-3 text-xs font-bold text-white shadow-md shadow-primary/20 hover:bg-[#4b58dd] transition cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Creating Account...' : 'Complete Patient Registration'}
          </button>
        </form>

        <div className="pt-2 text-center text-xs text-gray-500 border-t border-gray-100">
          Already have an account?{' '}
          <Link to="/login" className="font-bold text-primary hover:underline">
            Sign In Here
          </Link>
        </div>
      </div>
    </div>
  )
}
