import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import api from '../../api/axios'
import { useAuth } from '../../context/AuthContext'

export default function Profile() {
  const { user, updateUser } = useAuth()
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    age: '',
    gender: '',
  })
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || '',
        age: user.age || '',
        gender: user.gender || '',
      })
    }
  }, [user])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!formData.name.trim()) {
      return toast.error('Full name is required')
    }

    setLoading(true)
    try {
      const res = await api.put('/auth/profile', {
        name: formData.name.trim(),
        phone: formData.phone.trim(),
        age: formData.age ? Number(formData.age) : undefined,
        gender: formData.gender,
      })

      if (res.data.success) {
        toast.success('Profile updated successfully!')
        updateUser(res.data.data)
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update profile')
    } finally {
      setLoading(false)
    }
  }

  if (!user) {
    return (
      <div className="py-20 text-center space-y-4 max-w-md mx-auto">
        <div className="text-5xl">👤</div>
        <h2 className="text-xl font-bold text-gray-900">Sign in to Access Profile</h2>
        <p className="text-xs text-gray-500">
          Please log in to review and edit your patient contact particulars.
        </p>
        <Link
          to="/login"
          className="inline-block rounded-xl bg-primary px-8 py-3 text-xs font-semibold text-white shadow-xs hover:bg-[#4b58dd]"
        >
          Go to Login
        </Link>
      </div>
    )
  }

  return (
    <div className="py-8 max-w-2xl mx-auto space-y-8">
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-primary">
          Patient Account
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mt-1">
          Profile Management
        </h1>
        <p className="text-xs text-gray-500 mt-1">
          Keep your medical contact details and personal particulars accurate for prescriptions.
        </p>
      </div>

      <div className="rounded-3xl border border-gray-100 bg-white p-6 sm:p-10 shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="flex items-center gap-4 pb-6 border-b border-gray-100">
            <div className="h-16 w-16 rounded-2xl bg-gradient-to-tr from-primary to-indigo-600 text-white flex items-center justify-center font-black text-2xl shadow-md shadow-primary/20">
              {(formData.name || 'P')[0].toUpperCase()}
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900">{formData.name || 'Patient'}</h3>
              <p className="text-xs text-gray-500">{formData.email}</p>
              <span className="inline-block mt-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                Verified Patient Account
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-bold text-gray-700">Full Name *</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full rounded-xl border border-gray-200 p-3 text-xs sm:text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                placeholder="Your full legal name"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-bold text-gray-700">Email Address (Registered)</label>
              <input
                type="email"
                disabled
                value={formData.email}
                className="w-full rounded-xl border border-gray-100 bg-gray-50 p-3 text-xs sm:text-sm text-gray-500 cursor-not-allowed"
              />
              <span className="text-[10px] text-gray-400">Email is linked to authentication and cannot be changed.</span>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-700">Phone Number</label>
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full rounded-xl border border-gray-200 p-3 text-xs sm:text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                placeholder="+91 98765 43210"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-700">Age (Years)</label>
              <input
                type="number"
                min="1"
                max="120"
                value={formData.age}
                onChange={(e) => setFormData({ ...formData, age: e.target.value })}
                className="w-full rounded-xl border border-gray-200 p-3 text-xs sm:text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                placeholder="e.g. 28"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-bold text-gray-700">Gender</label>
              <select
                value={formData.gender}
                onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                className="w-full rounded-xl border border-gray-200 p-3 text-xs sm:text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="">Select Gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div className="pt-4 flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-primary px-8 py-3 text-xs font-bold text-white shadow-xs hover:bg-[#4b58dd] transition cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Saving Changes...' : 'Save Profile Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

