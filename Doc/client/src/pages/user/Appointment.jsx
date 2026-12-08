import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import SlotPicker, { toYMD } from '../../components/SlotPicker'
import api, { getFullImageUrl } from '../../api/axios'
import { useAuth } from '../../context/AuthContext'

export default function Appointment() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [doctor, setDoctor] = useState(null)
  const [loading, setLoading] = useState(true)
  const [selection, setSelection] = useState({ date: toYMD(new Date()), slot: '' })
  const [bookedSlots, setBookedSlots] = useState([])
  const [reason, setReason] = useState('')
  const [paymentMode, setPaymentMode] = useState('cash')
  const [booking, setBooking] = useState(false)

  useEffect(() => {
    const fetchDoctor = async () => {
      setLoading(true)
      try {
        const res = await api.get(`/doctors/${id}`)
        if (res.data.success) {
          setDoctor(res.data.data)
        }
      } catch (err) {
        toast.error(err.response?.data?.message || 'Doctor not found')
        setDoctor(null)
      } finally {
        setLoading(false)
      }
    }
    fetchDoctor()
  }, [id])

  useEffect(() => {
    if (!id || !selection.date) return
    const fetchBooked = async () => {
      try {
        const res = await api.get(`/appointments/booked-slots/${id}?date=${selection.date}`)
        if (res.data?.success) {
          setBookedSlots(res.data.bookedSlots || [])
        }
      } catch {
        setBookedSlots([])
      }
    }
    fetchBooked()
  }, [id, selection.date])

  const handleBook = async () => {
    if (!user) {
      toast.error('Please log in to book an appointment.')
      return navigate('/login')
    }

    if (!selection.slot) {
      return toast.error('Please select an available consultation time slot.')
    }

    if (!doctor.available) {
      return toast.error('This doctor is currently not accepting new appointments.')
    }

    setBooking(true)
    try {
      const payload = {
        doctorId: doctor._id,
        date: selection.date,
        slot: selection.slot,
        reason: reason.trim() || 'General OPD consultation',
        paymentMode,
      }

      const res = await api.post('/appointments', payload)

      if (res.data.success) {
        toast.success(`Booked with ${doctor.name} on ${selection.date} at ${selection.slot}!`)
        navigate('/my-appointments')
      }
    } catch (err) {
      const errorMsg =
        err.response?.data?.message || 'Failed to book appointment. Please try again.'
      toast.error(errorMsg)
    } finally {
      setBooking(false)
    }
  }

  if (loading) {
    return (
      <div className="py-24 text-center text-sm text-gray-400">
        <span className="inline-block animate-spin mr-2">🌀</span>
        Loading doctor profile and real-time appointment schedule...
      </div>
    )
  }

  if (!doctor) {
    return (
      <div className="py-20 text-center space-y-4">
        <p className="text-4xl">👨‍⚕️</p>
        <p className="text-gray-800 text-lg font-bold">Doctor Profile Not Found</p>
        <p className="text-xs text-gray-500 max-w-sm mx-auto">
          The requested doctor may have been relocated or is no longer listed in this department.
        </p>
        <button
          onClick={() => navigate('/doctors')}
          className="rounded-xl bg-primary px-6 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[#4b58dd] cursor-pointer"
        >
          Browse All Available Doctors
        </button>
      </div>
    )
  }

  const rawImage = getFullImageUrl(doctor.image)

  return (
    <div className="py-8 space-y-8 max-w-5xl mx-auto">
      {/* 1. Doctor Profile Overview Card */}
      <div className="rounded-3xl border border-gray-100 bg-white p-6 sm:p-8 shadow-sm flex flex-col md:flex-row gap-8 items-start">
        {/* Photo Column */}
        <div className="w-full md:w-64 shrink-0">
          <div className="relative h-64 w-full rounded-2xl overflow-hidden bg-gradient-to-b from-[#eef2ff] to-[#f8faff] flex items-center justify-center border border-gray-100">
            {rawImage ? (
              <img
                src={rawImage}
                alt={doctor.name}
                onError={(e) => {
                  e.target.style.display = 'none'
                  e.target.nextSibling.style.display = 'flex'
                }}
                className="h-full w-full object-cover object-top"
              />
            ) : null}
            <div
              className={`h-full w-full flex-col items-center justify-center text-primary/30 ${
                rawImage ? 'hidden' : 'flex'
              }`}
            >
              <span className="text-6xl">🩺</span>
            </div>

            <div className="absolute top-3 right-3">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold shadow-xs ${
                  doctor.available
                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20'
                    : 'bg-rose-50 text-rose-700 ring-1 ring-rose-600/20'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    doctor.available ? 'bg-emerald-500 animate-pulse' : 'bg-rose-400'
                  }`}
                />
                {doctor.available ? 'Accepting Patients' : 'Unavailable'}
              </span>
            </div>
          </div>
        </div>

        {/* Info Column */}
        <div className="flex-1 space-y-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-bold uppercase tracking-wider text-primary bg-primary/10 px-2.5 py-0.5 rounded-full">
                {doctor.speciality}
              </span>
              <span className="text-xs font-medium text-gray-500">
                {doctor.experience || 'Certified Specialist'}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 flex items-center gap-2">
              {doctor.name}
              <span className="text-primary text-xl" title="Verified Medical Officer">✓</span>
            </h1>

            <p className="text-sm font-semibold text-gray-600 mt-0.5">
              {doctor.degree || 'MBBS'}
            </p>
          </div>

          <div className="pt-2 border-t border-gray-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-1.5">
              Biography & Expertise
            </h3>
            <p className="text-sm text-gray-600 leading-relaxed">
              {doctor.about ||
                'Committed to providing evidence-based outpatient consultations, accurate diagnoses, and specialized treatment plans for all patients.'}
            </p>
          </div>

          <div className="flex items-center justify-between p-4 rounded-2xl bg-blue-50/60 border border-blue-100/80">
            <div>
              <p className="text-xs font-medium text-blue-900">OPD Consultation Fee</p>
              <p className="text-xl font-bold text-gray-900">₹{doctor.fee ?? 500}</p>
            </div>
            <span className="text-xs font-semibold text-blue-700 bg-white px-3 py-1.5 rounded-xl shadow-xs">
              Includes Digital PDF Rx
            </span>
          </div>
        </div>
      </div>

      {/* 2. Slot Selection & Booking Section */}
      <div className="rounded-3xl border border-gray-100 bg-white p-6 sm:p-8 shadow-sm space-y-6">
        {/* Live Delay Advisory Banner */}
        {doctor.delayNotice?.isDelayed && (
          <div className="p-4 bg-amber-50 rounded-2xl border border-amber-300 flex items-start gap-3 text-amber-900 text-xs">
            <span className="text-xl">⏳</span>
            <div>
              <p className="font-bold text-amber-950">
                Live OPD Advisory: Consultations Running with ~{doctor.delayNotice.delayMinutes} mins Delay
              </p>
              <p className="text-[11px] text-amber-800 mt-0.5">
                Reason: {doctor.delayNotice.reason || 'Complex clinical consultation in progress'}.
                Your booked slot remains valid and will be attended in sequential queue.
              </p>
            </div>
          </div>
        )}

        {/* Doctor Temporary Pause Notice */}
        {doctor.isPaused && (
          <div className="p-4 bg-rose-50 rounded-2xl border border-rose-300 flex items-start gap-3 text-rose-900 text-xs">
            <span className="text-xl">⏸️</span>
            <div>
              <p className="font-bold text-rose-950">Doctor has temporarily paused new appointments</p>
              <p className="text-[11px] text-rose-800 mt-0.5">
                Notice: {doctor.pauseReason || 'Doctor is currently attending an emergency triage. OPD will resume shortly.'}
              </p>
            </div>
          </div>
        )}

        <div>
          <h2 className="text-xl font-bold text-gray-900">Choose Appointment Slot</h2>
          <p className="text-xs text-gray-500 mt-1">
            Pick a date and an open slot. Slots marked in gray are already reserved.
          </p>
        </div>

        <SlotPicker
          onChange={setSelection}
          availableSlots={doctor.slots}
          bookedSlots={bookedSlots}
        />

        {/* Selected Slot Feedback */}
        {selection.slot ? (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium">
            <span>✓</span> Selected: <strong>{selection.date}</strong> at <strong>{selection.slot}</strong>
          </div>
        ) : (
          <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 p-3 rounded-xl">
            👉 Please tap a time slot above to reserve your consultation.
          </div>
        )}

        {/* Reason / Symptoms input */}
        <div className="space-y-2 pt-2 border-t border-gray-100">
          <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
            Reason for Visit / Symptoms
          </label>
          <input
            type="text"
            placeholder="e.g. Cough and throat ache for 3 days, routine blood pressure check"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full text-xs sm:text-sm rounded-xl border border-gray-200 p-3 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        {/* Payment mode choice */}
        <div className="space-y-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
            Payment Mode
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { id: 'cash', label: 'Cash at OPD Desk', desc: 'Pay when visiting hospital clinic' },
              { id: 'online', label: 'UPI / Online', desc: 'Instant confirmation on site' },
              { id: 'card', label: 'Credit / Debit Card', desc: 'Card swipe at reception' },
            ].map((pm) => (
              <label
                key={pm.id}
                onClick={() => setPaymentMode(pm.id)}
                className={`flex flex-col p-3 rounded-2xl border cursor-pointer transition ${
                  paymentMode === pm.id
                    ? 'border-primary bg-primary/5 text-primary'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-gray-900">{pm.label}</span>
                  <input
                    type="radio"
                    name="paymentMode"
                    checked={paymentMode === pm.id}
                    onChange={() => setPaymentMode(pm.id)}
                    className="accent-primary"
                  />
                </div>
                <span className="text-[11px] text-gray-500">{pm.desc}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Action Button */}
        <div className="pt-4">
          <button
            type="button"
            onClick={handleBook}
            disabled={booking || !doctor.available || !selection.slot}
            className="w-full sm:w-auto rounded-2xl bg-[#5f6fff] px-10 py-3.5 text-sm font-bold text-white shadow-md shadow-primary/20 hover:bg-[#4b58dd] transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {booking ? 'Securing Slot...' : `Confirm Appointment with ${doctor.name}`}
          </button>
        </div>
      </div>
    </div>
  )
}
