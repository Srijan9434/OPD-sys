import { useState, useEffect } from 'react'
import toast from 'react-hot-toast'
import DoctorNavbar from '../../components/doctor/DoctorNavbar'
import { doctorApi, getFullImageUrl } from '../../api/doctorApi'

export default function DoctorProfile() {
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)

  const [form, setForm] = useState({
    name: '',
    phone: '',
    speciality: '',
    degree: '',
    experience: '',
    fee: 500,
    about: '',
    available: true,
  })

  const fetchProfile = async () => {
    setLoading(true)
    try {
      const res = await doctorApi.getProfile()
      if (res.data.success && res.data.data) {
        const doc = res.data.data
        setProfile(doc)
        setForm({
          name: doc.name || doc.user?.name || '',
          phone: doc.user?.phone || '',
          speciality: doc.speciality || '',
          degree: doc.degree || 'MBBS',
          experience: doc.experience || '',
          fee: doc.fee ?? 500,
          about: doc.about || '',
          available: doc.available ?? true,
        })
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load doctor profile')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchProfile()
  }, [])

  const handleFormChange = (e) => {
    const { name, value, type, checked } = e.target
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    if (!form.name.trim()) return toast.error('Doctor name is required')

    setSaving(true)
    try {
      const res = await doctorApi.updateProfile({
        name: form.name.trim(),
        phone: form.phone.trim(),
        degree: form.degree.trim(),
        experience: form.experience.trim(),
        fee: Number(form.fee),
        about: form.about.trim(),
        available: form.available,
      })

      if (res.data.success) {
        toast.success('Doctor profile updated successfully!')
        setProfile(res.data.data)
        // Update user in localStorage
        const storedUser = JSON.parse(localStorage.getItem('user') || '{}')
        localStorage.setItem(
          'user',
          JSON.stringify({ ...storedUser, name: form.name.trim() })
        )
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update profile')
    } finally {
      setSaving(false)
    }
  }

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Client-side file type check
    const allowed = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp']
    if (!allowed.includes(file.type)) {
      return toast.error('Please upload a valid JPG, PNG, or WEBP image.')
    }

    if (file.size > 5 * 1024 * 1024) {
      return toast.error('File size exceeds the 5MB limit.')
    }

    const formData = new FormData()
    formData.append('image', file)

    setUploading(true)
    try {
      const res = await doctorApi.uploadImage(formData)
      if (res.data.success) {
        toast.success('Profile picture updated successfully!')
        fetchProfile()
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to upload profile picture')
    } finally {
      setUploading(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen pb-16">
        <DoctorNavbar />
        <div className="py-24 text-center text-sm text-gray-400">
          <span className="inline-block animate-spin mr-2">🌀</span>
          Loading doctor credentials and profile...
        </div>
      </div>
    )
  }

  const rawImage = getFullImageUrl(profile?.image)

  return (
    <div className="min-h-screen pb-16">
      <DoctorNavbar />

      <div className="max-w-4xl mx-auto space-y-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary">
            Practitioner Account
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mt-1">
            Doctor Profile & Settings
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Update your public profile, consultation fee, medical credentials, and profile image.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* 1. Profile Picture Card with Multer Upload */}
          <div className="md:col-span-1 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm space-y-4 text-center">
            <div className="relative mx-auto h-48 w-48 rounded-2xl overflow-hidden bg-gradient-to-b from-[#eef2ff] to-[#f8faff] border border-gray-200 flex items-center justify-center">
              {rawImage ? (
                <img
                  src={rawImage}
                  alt={profile?.name || 'Doctor'}
                  onError={(e) => {
                    e.target.style.display = 'none'
                    e.target.nextSibling.style.display = 'flex'
                  }}
                  className="h-full w-full object-cover object-top"
                />
              ) : null}
              <div
                className={`h-full w-full flex-col items-center justify-center text-primary/40 ${
                  rawImage ? 'hidden' : 'flex'
                }`}
              >
                <span className="text-5xl">🩺</span>
              </div>
            </div>

            <div>
              <h3 className="font-bold text-gray-900">{profile?.name}</h3>
              <p className="text-xs text-primary font-semibold">{profile?.speciality}</p>
              <p className="text-[11px] text-gray-400 mt-0.5">{profile?.user?.email}</p>
            </div>

            <div className="pt-2">
              <label className="block w-full cursor-pointer rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#4b58dd] transition">
                {uploading ? 'Uploading Picture...' : '📷 Change Profile Picture'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,image/webp"
                  onChange={handleImageUpload}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
              <span className="block text-[10px] text-gray-400 mt-1.5">
                Supports JPG, PNG, WEBP (Max 5MB)
              </span>
            </div>

            <div className="pt-4 border-t border-gray-100 flex items-center justify-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  profile?.available ? 'bg-emerald-500 animate-pulse' : 'bg-rose-400'
                }`}
              />
              <span className="text-xs font-semibold text-gray-700">
                {profile?.available ? 'Accepting Patients' : 'Currently Away / On Leave'}
              </span>
            </div>
          </div>

          {/* 2. Doctor Information Form */}
          <div className="md:col-span-2 rounded-3xl border border-gray-100 bg-white p-6 sm:p-8 shadow-sm">
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <h2 className="text-base font-bold text-gray-900 pb-2 border-b border-gray-100">
                Edit Professional Credentials
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700">Doctor Name *</label>
                  <input
                    type="text"
                    required
                    name="name"
                    value={form.name}
                    onChange={handleFormChange}
                    className="w-full rounded-xl border border-gray-200 p-2.5 text-xs focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    placeholder="e.g. Dr. John Smith"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700">Clinical Speciality</label>
                  <input
                    type="text"
                    disabled
                    value={form.speciality}
                    className="w-full rounded-xl border border-gray-100 bg-gray-50 p-2.5 text-xs text-gray-500 cursor-not-allowed"
                  />
                  <span className="text-[10px] text-gray-400">Speciality is managed by hospital admin.</span>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700">Medical Degree / Qualification</label>
                  <input
                    type="text"
                    name="degree"
                    value={form.degree}
                    onChange={handleFormChange}
                    className="w-full rounded-xl border border-gray-200 p-2.5 text-xs focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    placeholder="e.g. MBBS, MD (General Medicine)"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700">Years of Experience</label>
                  <input
                    type="text"
                    name="experience"
                    value={form.experience}
                    onChange={handleFormChange}
                    className="w-full rounded-xl border border-gray-200 p-2.5 text-xs focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    placeholder="e.g. 8 Years"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700">OPD Consultation Fee (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    name="fee"
                    value={form.fee}
                    onChange={handleFormChange}
                    className="w-full rounded-xl border border-gray-200 p-2.5 text-xs focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    placeholder="500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700">Contact Phone Number</label>
                  <input
                    type="tel"
                    name="phone"
                    value={form.phone}
                    onChange={handleFormChange}
                    className="w-full rounded-xl border border-gray-200 p-2.5 text-xs focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    placeholder="+91 98765 43210"
                  />
                </div>
              </div>

              <div className="space-y-1 pt-2">
                <label className="text-xs font-bold text-gray-700">Doctor Biography & Clinical Focus</label>
                <textarea
                  rows="4"
                  name="about"
                  value={form.about}
                  onChange={handleFormChange}
                  className="w-full rounded-xl border border-gray-200 p-2.5 text-xs focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  placeholder="Share details of your clinical focus, treatments, and hospital consultation hours..."
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <input
                  type="checkbox"
                  id="available"
                  name="available"
                  checked={form.available}
                  onChange={handleFormChange}
                  className="h-4 w-4 rounded-sm border-gray-300 accent-primary"
                />
                <label htmlFor="available" className="text-xs font-semibold text-gray-800 cursor-pointer">
                  Available for Patient Bookings (Uncheck to temporarily pause bookings)
                </label>
              </div>

              <div className="pt-4 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#5f6fff] px-8 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#4b58dd] transition cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Doctor Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}

