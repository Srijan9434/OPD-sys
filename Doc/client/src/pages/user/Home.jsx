import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import DoctorCard from '../../components/DoctorCard'
import { specialities } from '../../api/mockData'
import api from '../../api/axios'

export default function Home() {
  const navigate = useNavigate()
  const [doctorsList, setDoctorsList] = useState([])
  const [specialitiesList, setSpecialitiesList] = useState([])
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
        const res = await api.get('/doctors')
        if (res.data.success) {
          setDoctorsList(res.data.data)
        }
      } catch (err) {
        toast.error(err.response?.data?.message || 'Could not load doctors')
      } finally {
        setLoading(false)
      }
    }
    fetchDoctors()
  }, [])

  return (
    <div className="space-y-20 py-6">
      {/* 1. Hero Section */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#5f6fff] via-[#5263ff] to-[#4353ea] text-white p-8 sm:p-12 lg:p-16 shadow-xl shadow-primary/10">
        <div className="relative z-10 max-w-2xl space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/20 px-3.5 py-1 text-xs font-semibold backdrop-blur-md">
            <span>🩺</span> Official Hospital OPD Consultation System
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight">
            Seamless Healthcare, <br />
            <span className="text-blue-100">Zero Waiting Lines.</span>
          </h1>

          <p className="text-sm sm:text-base text-blue-100/90 leading-relaxed font-light">
            Connect with verified hospital medical specialists, secure consultation slots in seconds,
            and instantly access your official digital prescriptions anywhere, anytime.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Link
              to="/doctors"
              className="rounded-2xl bg-white px-7 py-3.5 text-sm font-bold text-primary shadow-lg shadow-black/10 transition hover:scale-105 hover:bg-blue-50"
            >
              Book an Appointment →
            </Link>

            <Link
              to="/about"
              className="rounded-2xl border border-white/40 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
            >
              How OPD Works
            </Link>
          </div>
        </div>

        {/* Hero Decorative Shapes */}
        <div className="absolute right-0 top-0 h-full w-1/3 opacity-20 pointer-events-none hidden md:block">
          <div className="absolute -right-20 -top-20 h-96 w-96 rounded-full bg-white/30 blur-3xl" />
          <div className="absolute right-20 bottom-0 h-64 w-64 rounded-full bg-blue-300/30 blur-2xl" />
        </div>
      </section>

      {/* 2. Key Stats Highlights */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Verified Specialists', value: '50+', icon: '👨‍⚕️' },
          { label: 'Outpatient Consultations', value: '15,000+', icon: '📋' },
          { label: 'Instant Digital PDF', value: '100% Rx', icon: '📄' },
          { label: 'Patient Rating', value: '4.9 / 5.0', icon: '⭐' },
        ].map((stat, i) => (
          <div
            key={i}
            className="flex items-center gap-4 rounded-2xl border border-gray-100 bg-white p-5 shadow-xs"
          >
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-2xl">
              {stat.icon}
            </div>
            <div>
              <p className="text-xl font-bold text-gray-900">{stat.value}</p>
              <p className="text-xs text-gray-500 font-medium">{stat.label}</p>
            </div>
          </div>
        ))}
      </section>

      {/* 3. Find by Speciality */}
      <section className="space-y-6">
        <div className="text-center max-w-xl mx-auto space-y-2">
          <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">
            Browse by Clinical Speciality
          </h2>
          <p className="text-xs sm:text-sm text-gray-500">
            Find the exact medical expertise you need from our dedicated OPD clinical departments.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-8 gap-4 pt-4">
          {specialitiesList.map((spec) => (
            <Link
              key={spec.name || spec._id}
              to={`/doctors/${encodeURIComponent(spec.name)}`}
              className="group flex flex-col items-center justify-center p-4 rounded-2xl border border-gray-100 bg-white shadow-xs hover:border-primary/40 hover:shadow-md hover:-translate-y-1 transition-all text-center"
            >
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-tr from-[#eef2ff] to-[#f4f7ff] text-2xl group-hover:scale-110 transition-transform mb-3">
                {spec.icon || '🩺'}
              </span>
              <span className="text-xs font-semibold text-gray-800 group-hover:text-primary transition line-clamp-2">
                {spec.name}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. Top Doctors */}
      <section className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">
              Featured OPD Physicians
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Experienced doctors ready for consultation today.
            </p>
          </div>
          <Link
            to="/doctors"
            className="text-sm font-semibold text-primary hover:text-[#4b58dd] transition flex items-center gap-1"
          >
            View all doctors →
          </Link>
        </div>

        {loading ? (
          <div className="py-20 text-center text-sm text-gray-400">
            <span className="inline-block animate-spin mr-2">🌀</span>
            Loading hospital specialists...
          </div>
        ) : doctorsList.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {doctorsList.slice(0, 8).map((doc) => (
              <DoctorCard key={doc._id} doctor={doc} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-gray-200 p-12 text-center">
            <p className="text-4xl mb-3">👨‍⚕️</p>
            <h3 className="text-base font-semibold text-gray-800">No Doctors Active Right Now</h3>
            <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
              Doctors will appear here as soon as they are added by hospital administrators.
            </p>
          </div>
        )}
      </section>

      {/* 5. How It Works Workflow */}
      <section className="rounded-3xl bg-gray-50/70 border border-gray-100 p-8 sm:p-12">
        <div className="text-center max-w-xl mx-auto mb-10">
          <h2 className="text-2xl font-bold text-gray-900">How OPD System Works</h2>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Skip hospital waiting queues in three straightforward steps.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[
            {
              step: '01',
              title: 'Select Doctor & Speciality',
              desc: 'Browse our credentialed doctors by department, experience, and consultation charges.',
              icon: '🔍',
            },
            {
              step: '02',
              title: 'Pick An Available Slot',
              desc: 'Select your preferred appointment date and time slot from the live OPD doctor schedule.',
              icon: '🗓️',
            },
            {
              step: '03',
              title: 'Consult & Download Rx',
              desc: 'Attend your consultation and immediately download your doctor-signed digital PDF prescription.',
              icon: '📑',
            },
          ].map((item, idx) => (
            <div key={idx} className="relative rounded-2xl bg-white p-6 shadow-xs border border-gray-100">
              <span className="text-xs font-black text-primary/40 uppercase tracking-widest">
                Step {item.step}
              </span>
              <div className="text-3xl my-3">{item.icon}</div>
              <h3 className="text-base font-bold text-gray-900 mb-2">{item.title}</h3>
              <p className="text-xs text-gray-500 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 6. CTA Banner */}
      <section className="rounded-3xl bg-[#5f6fff] text-white p-8 sm:p-12 flex flex-col md:flex-row items-center justify-between gap-6 shadow-lg shadow-primary/20">
        <div className="space-y-2 text-center md:text-left">
          <h3 className="text-2xl sm:text-3xl font-bold">
            Ready to schedule your consultation?
          </h3>
          <p className="text-xs sm:text-sm text-blue-100">
            Sign up now to manage appointments, medical histories, and downloadable prescriptions.
          </p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => navigate('/register')}
            className="rounded-xl bg-white px-6 py-3 text-sm font-bold text-primary shadow-xs hover:bg-blue-50 transition cursor-pointer"
          >
            Create Patient Account
          </button>
        </div>
      </section>
    </div>
  )
}
