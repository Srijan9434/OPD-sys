import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import DoctorCard from '../../components/DoctorCard'
import { specialities } from '../../api/mockData'
import api from '../../api/axios'

export default function Doctors() {
  const { speciality } = useParams()
  const navigate = useNavigate()
  const [doctorsList, setDoctorsList] = useState([])
  const [specialitiesList, setSpecialitiesList] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [onlyAvailable, setOnlyAvailable] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchSpecialities = async () => {
      try {
        const res = await api.get('/specialities')
        if (res.data.success && res.data.data?.length > 0) {
          setSpecialitiesList(res.data.data)
        } else {
          setSpecialitiesList(specialities)
        }
      } catch {
        setSpecialitiesList(specialities)
      }
    }
    fetchSpecialities()
  }, [])

  useEffect(() => {
    const fetchDoctors = async () => {
      setLoading(true)
      try {
        const params = speciality ? { speciality } : {}
        const res = await api.get('/doctors', { params })
        if (res.data.success) {
          setDoctorsList(res.data.data)
        }
      } catch (err) {
        toast.error(err.response?.data?.message || 'Failed to load doctors')
      } finally {
        setLoading(false)
      }
    }
    fetchDoctors()
  }, [speciality])

  const toggleSpeciality = (name) => {
    if (speciality === name) {
      navigate('/doctors')
    } else {
      navigate(`/doctors/${encodeURIComponent(name)}`)
    }
  }

  // Filtered doctors list based on search and availability
  const filteredDoctors = useMemo(() => {
    return doctorsList.filter((doc) => {
      const matchSearch =
        !searchQuery.trim() ||
        doc.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        doc.speciality?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        doc.degree?.toLowerCase().includes(searchQuery.toLowerCase())

      const matchAvailable = !onlyAvailable || doc.available === true

      return matchSearch && matchAvailable
    })
  }, [doctorsList, searchQuery, onlyAvailable])

  return (
    <div className="py-8 space-y-8">
      {/* Header and Search */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-gray-100">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary">
            OPD Medical Directory
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mt-1">
            {speciality ? `${speciality} Specialists` : 'All Medical Practitioners'}
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Browse our licensed physicians, check active slots, and book your clinical consultation.
          </p>
        </div>

        {/* Search & Available Filter Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm">
              🔍
            </span>
            <input
              type="text"
              placeholder="Search doctor or keyword..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full sm:w-64 rounded-xl border border-gray-200 bg-white pl-9 pr-4 py-2.5 text-xs text-gray-800 placeholder-gray-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 shadow-xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setOnlyAvailable(!onlyAvailable)}
            className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold border transition cursor-pointer ${
              onlyAvailable
                ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${onlyAvailable ? 'bg-emerald-500' : 'bg-gray-400'}`}
            />
            Available Only
          </button>
        </div>
      </div>

      {/* Main Content Layout */}
      <div className="flex flex-col lg:flex-row gap-8 items-start">
        {/* Speciality Sidebar */}
        <aside className="w-full lg:w-64 shrink-0 space-y-4">
          <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between pb-3 mb-2 border-b border-gray-100">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-700">
                Specialities
              </span>
              {speciality && (
                <button
                  type="button"
                  onClick={() => navigate('/doctors')}
                  className="text-[11px] font-semibold text-primary hover:underline"
                >
                  Clear filter
                </button>
              )}
            </div>

            <div className="space-y-1 max-h-[460px] overflow-y-auto pr-1">
              <button
                type="button"
                onClick={() => navigate('/doctors')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${
                  !speciality
                    ? 'bg-primary text-white shadow-xs font-bold'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                <span>All Specialities</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${!speciality ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500'}`}>
                  {doctorsList.length}
                </span>
              </button>

              {specialitiesList.map((s) => {
                const isActive = speciality === s.name
                return (
                  <button
                    key={s.name || s._id}
                    type="button"
                    onClick={() => toggleSpeciality(s.name)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition text-left cursor-pointer ${
                      isActive
                        ? 'bg-primary text-white shadow-xs font-bold'
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <span>{s.icon || '🩺'}</span>
                    <span className="truncate flex-1">{s.name}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </aside>

        {/* Doctor Grid */}
        <div className="flex-1 w-full">
          {loading ? (
            <div className="py-24 text-center text-sm text-gray-400">
              <span className="inline-block animate-spin mr-2">🌀</span>
              Loading hospital doctors...
            </div>
          ) : filteredDoctors.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-200 bg-white p-12 text-center">
              <p className="text-4xl mb-3">🔍</p>
              <h3 className="text-base font-bold text-gray-800">No Doctors Match Your Criteria</h3>
              <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
                Try clearing your search query or selecting a different clinical speciality.
              </p>
              {(searchQuery || speciality || onlyAvailable) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('')
                    setOnlyAvailable(false)
                    navigate('/doctors')
                  }}
                  className="mt-4 rounded-xl bg-primary/10 px-4 py-2 text-xs font-semibold text-primary hover:bg-primary/20 transition cursor-pointer"
                >
                  Reset all filters
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-gray-500 px-1">
                <span>
                  Showing <strong>{filteredDoctors.length}</strong> doctor{filteredDoctors.length === 1 ? '' : 's'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {filteredDoctors.map((doc) => (
                  <DoctorCard key={doc._id} doctor={doc} />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
