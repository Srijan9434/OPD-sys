import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import ConfirmModal from '../../components/ConfirmModal'
import SlotPicker, { toYMD } from '../../components/SlotPicker'
import api, { getFullImageUrl, downloadPrescriptionPDF, downloadReceiptPDF } from '../../api/axios'
import { useAuth } from '../../context/AuthContext'

const TABS = [
  { id: 'Upcoming', label: 'Upcoming Consultations' },
  { id: 'Past', label: 'Completed & Prescriptions' },
  { id: 'Cancelled', label: 'Cancelled / Rejected' },
]

const statusBadgeClasses = {
  pending: 'bg-amber-50 text-amber-700 ring-1 ring-amber-600/20',
  confirmed: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20',
  waiting: 'bg-purple-50 text-purple-700 ring-1 ring-purple-600/20',
  'in-consultation': 'bg-blue-50 text-blue-700 ring-1 ring-blue-600/20',
  completed: 'bg-sky-50 text-sky-700 ring-1 ring-sky-600/20',
  cancelled: 'bg-rose-50 text-rose-700 ring-1 ring-rose-600/20',
  rejected: 'bg-rose-50 text-rose-700 ring-1 ring-rose-600/20',
  'doctor-unavailable': 'bg-orange-50 text-orange-700 ring-1 ring-orange-600/20',
}

const inTab = (a, tab) => {
  if (tab === 'Upcoming') return ['pending', 'confirmed', 'waiting', 'in-consultation', 'doctor-unavailable'].includes(a.status)
  if (tab === 'Past') return a.status === 'completed'
  return ['cancelled', 'rejected'].includes(a.status)
}

const formatDate = (d) => {
  if (!d) return ''
  try {
    return new Date(d + 'T00:00:00').toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  } catch {
    return d
  }
}

export default function MyAppointments() {
  const { user } = useAuth()
  const [appointments, setAppointments] = useState([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('Upcoming')
  const [cancelId, setCancelId] = useState(null)
  const [viewingAppointment, setViewingAppointment] = useState(null)
  const [reschedAppointment, setReschedAppointment] = useState(null)
  const [newSel, setNewSel] = useState({ date: toYMD(new Date()), slot: '' })
  const [rescheduleDoctorSlots, setRescheduleDoctorSlots] = useState([])
  const [rescheduleBookedSlots, setRescheduleBookedSlots] = useState([])
  const [downloadingId, setDownloadingId] = useState(null)
  const [downloadingReceiptId, setDownloadingReceiptId] = useState(null)

  const fetchAppointments = async () => {
    if (!user) return
    setLoading(true)
    try {
      const res = await api.get('/appointments/my')
      if (res.data.success) {
        setAppointments(res.data.data)
      } else {
        toast.error(res.data.message || 'Failed to fetch appointments')
        setAppointments([])
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load your appointments')
      setAppointments([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (user) {
      fetchAppointments()
    } else {
      setLoading(false)
    }
  }, [user])

  const list = appointments.filter((a) => inTab(a, tab))

  const confirmCancel = async () => {
    if (!cancelId) return
    try {
      const res = await api.put(`/appointments/${cancelId}/cancel`, {
        reason: 'Cancelled by patient',
      })
      if (res.data.success) {
        toast.success('Appointment cancelled successfully')
        fetchAppointments()
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel appointment')
    } finally {
      setCancelId(null)
    }
  }

  const openResched = (apt) => {
    setReschedAppointment(apt)
    setNewSel({ date: toYMD(new Date()), slot: '' })
    setRescheduleDoctorSlots(apt.doctor?.slots || [])
    fetchBookedSlotsForDoctor(apt.doctor?._id, toYMD(new Date()))
  }

  const fetchBookedSlotsForDoctor = async (doctorId, date) => {
    if (!doctorId || !date) return
    try {
      const res = await api.get(`/appointments/booked-slots/${doctorId}?date=${date}`)
      if (res.data?.success) {
        setRescheduleBookedSlots(res.data.bookedSlots || [])
      }
    } catch {
      setRescheduleBookedSlots([])
    }
  }

  const handleRescheduleDateSlotChange = (newSelection) => {
    setNewSel(newSelection)
    if (reschedAppointment && newSelection.date) {
      fetchBookedSlotsForDoctor(reschedAppointment.doctor?._id, newSelection.date)
    }
  }

  const confirmResched = async () => {
    if (!newSel.slot) return toast.error('Please select a new time slot')
    try {
      const res = await api.put(`/appointments/${reschedAppointment._id}/reschedule`, {
        date: newSel.date,
        slot: newSel.slot,
      })
      if (res.data.success) {
        toast.success('Appointment rescheduled successfully!')
        fetchAppointments()
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reschedule appointment')
    } finally {
      setReschedAppointment(null)
    }
  }

  const handleDownloadPdf = async (aptId) => {
    setDownloadingId(aptId)
    try {
      await downloadPrescriptionPDF(aptId)
      toast.success('Prescription PDF downloaded!')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to download prescription PDF')
    } finally {
      setDownloadingId(null)
    }
  }

  if (!user) {
    return (
      <div className="py-20 text-center space-y-4 max-w-md mx-auto">
        <div className="text-5xl">🔐</div>
        <h2 className="text-xl font-bold text-gray-900">Sign in to View Appointments</h2>
        <p className="text-xs text-gray-500">
          Access your confirmed clinical bookings, download official prescriptions, and manage doctor appointments.
        </p>
        <Link
          to="/login"
          className="inline-block rounded-xl bg-primary px-8 py-3 text-xs font-semibold text-white shadow-md shadow-primary/20 hover:bg-[#4b58dd] transition"
        >
          Go to Patient Login
        </Link>
      </div>
    )
  }

  const upcomingCount = appointments.filter((a) => inTab(a, 'Upcoming')).length
  const pastCount = appointments.filter((a) => inTab(a, 'Past')).length

  return (
    <div className="py-8 space-y-8 max-w-6xl mx-auto">
      {/* Dashboard Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-gray-100">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary">
            Patient Dashboard
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mt-1">
            My Appointments
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Track status, reschedule slots, and download official medical prescriptions.
          </p>
        </div>

        <div className="flex gap-2">
          <Link
            to="/doctors"
            className="rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#4b58dd] transition cursor-pointer"
          >
            + Book New Appointment
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 p-1.5 rounded-2xl bg-gray-100/80 w-fit">
        {TABS.map((t) => {
          const isActive = tab === t.id
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
                isActive
                  ? 'bg-white text-gray-900 shadow-xs'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              {t.label}
              {t.id === 'Upcoming' && upcomingCount > 0 && (
                <span className="ml-2 rounded-full bg-primary/10 text-primary px-2 py-0.5 text-[10px]">
                  {upcomingCount}
                </span>
              )}
              {t.id === 'Past' && pastCount > 0 && (
                <span className="ml-2 rounded-full bg-sky-100 text-sky-800 px-2 py-0.5 text-[10px]">
                  {pastCount}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* List Content */}
      {loading ? (
        <div className="py-24 text-center text-sm text-gray-400">
          <span className="inline-block animate-spin mr-2">🌀</span>
          Loading your appointment records...
        </div>
      ) : list.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-gray-200 bg-white p-16 text-center space-y-3">
          <p className="text-4xl">📋</p>
          <h3 className="text-base font-bold text-gray-800">
            No {tab.toLowerCase()} appointments found
          </h3>
          <p className="text-xs text-gray-500 max-w-sm mx-auto">
            {tab === 'Upcoming'
              ? 'You have no scheduled outpatient consultations. Schedule your visit with one of our specialized doctors.'
              : tab === 'Past'
              ? 'Past consultations and prescriptions will appear here once your doctor completes the appointment.'
              : 'You have no cancelled appointments.'}
          </p>
          {tab === 'Upcoming' && (
            <Link
              to="/doctors"
              className="inline-block mt-2 rounded-xl bg-primary px-6 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#4b58dd] transition"
            >
              Find a Doctor Now
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {list.map((apt) => {
            const doc = apt.doctor || {}
            const rawImage = getFullImageUrl(doc.image)
            const hasPrescription =
              apt.prescription &&
              (apt.prescription.diagnosis ||
                apt.prescription.symptoms ||
                (apt.prescription.medicines && apt.prescription.medicines.length > 0))

            return (
              <div
                key={apt._id}
                className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 rounded-2xl border border-gray-100 bg-white p-5 shadow-xs hover:shadow-md transition"
              >
                {/* Doctor and Date Details */}
                <div className="flex items-start gap-4">
                  <div className="relative h-20 w-20 shrink-0 rounded-xl overflow-hidden bg-gradient-to-b from-blue-50 to-indigo-50 border border-gray-100 flex items-center justify-center">
                    {rawImage ? (
                      <img
                        src={rawImage}
                        alt={doc.name || 'Doctor'}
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
                      <span className="text-2xl">🩺</span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          statusBadgeClasses[apt.status] || 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        {apt.status.toUpperCase()}
                      </span>

                      {apt.payment?.status === 'paid' ? (
                        <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                          Fee Paid ₹{apt.payment?.amount || doc.fee}
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">
                          Pay at OPD: ₹{apt.payment?.amount || doc.fee || 500}
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-extrabold text-gray-900">
                      {doc.name || 'Assigned Specialist'}
                    </h3>

                    <p className="text-xs font-medium text-gray-500">
                      {doc.speciality || 'General Medicine'} · {doc.degree || 'MBBS'}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-gray-700">
                      <span className="font-semibold text-gray-900">
                        🗓️ {formatDate(apt.date)}
                      </span>
                      <span>·</span>
                      <span className="font-semibold text-primary">
                        ⏰ {apt.slot}
                      </span>
                      {apt.estimatedSlot && apt.estimatedSlot !== apt.slot && (
                        <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                          Est: {apt.estimatedSlot}
                        </span>
                      )}
                    </div>

                    {/* Delay Notice Banner for Patient */}
                    {(apt.delayMinutes > 0 || (doc.delayNotice?.isDelayed && apt.date === new Date().toISOString().split('T')[0])) && (
                      <div className="flex items-center gap-1.5 p-2 bg-amber-50 rounded-lg border border-amber-200 text-amber-900 text-xs font-semibold mt-1">
                        <span>⏳</span>
                        <span>
                          Consultations currently delayed by ~{apt.delayMinutes || doc.delayNotice?.delayMinutes}m ({apt.delayReason || doc.delayNotice?.reason || 'Clinical delay'}).
                          {apt.estimatedSlot ? ` Estimated slot: ${apt.estimatedSlot}` : ''}
                        </span>
                      </div>
                    )}

                    {apt.reason && (
                      <p className="text-xs text-gray-500 pt-0.5">
                        <strong className="text-gray-700">Visit Reason:</strong> {apt.reason}
                      </p>
                    )}

                    {apt.status === 'doctor-unavailable' && (
                      <p className="text-xs font-semibold text-orange-600 pt-1">
                        ⚠️ Doctor unavailable on this date ({apt.cancelReason || 'Emergency Leave'}). Please reschedule below.
                      </p>
                    )}
                  </div>
                </div>

                {/* Actions Button Group */}
                <div className="flex flex-wrap sm:flex-col gap-2 w-full sm:w-auto shrink-0 justify-end">
                  {tab === 'Upcoming' && (
                    <>
                      <button
                        type="button"
                        onClick={() => openResched(apt)}
                        className="flex-1 sm:flex-initial rounded-xl border border-gray-200 px-4 py-2 text-xs font-bold text-gray-700 hover:border-primary hover:text-primary transition cursor-pointer"
                      >
                        Reschedule Slot
                      </button>

                      <button
                        type="button"
                        onClick={() => setCancelId(apt._id)}
                        className="flex-1 sm:flex-initial rounded-xl border border-rose-200 bg-rose-50/50 px-4 py-2 text-xs font-bold text-rose-600 hover:bg-rose-100 transition cursor-pointer"
                      >
                        Cancel Visit
                      </button>
                    </>
                  )}

                  {tab === 'Past' && (
                    <>
                      {hasPrescription ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setViewingAppointment(apt)}
                            className="flex-1 sm:flex-initial rounded-xl border border-gray-200 px-4 py-2 text-xs font-bold text-gray-700 hover:border-primary hover:text-primary transition cursor-pointer"
                          >
                            👁️ View Rx Details
                          </button>

                          <button
                            type="button"
                            disabled={downloadingId === apt._id}
                            onClick={() => handleDownloadPdf(apt._id)}
                            className="flex-1 sm:flex-initial rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#4b58dd] transition cursor-pointer disabled:opacity-50"
                          >
                            {downloadingId === apt._id ? 'Generating...' : '📥 Download PDF Rx'}
                          </button>

                          {apt.payment?.status === 'paid' && (
                            <button
                              type="button"
                              disabled={downloadingReceiptId === apt._id}
                              onClick={async () => {
                                setDownloadingReceiptId(apt._id)
                                try {
                                  await downloadReceiptPDF(apt._id)
                                  toast.success('Official payment receipt downloaded')
                                } catch (err) {
                                  toast.error(err.response?.data?.message || 'Failed to download receipt')
                                } finally {
                                  setDownloadingReceiptId(null)
                                }
                              }}
                              className="flex-1 sm:flex-initial rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50"
                            >
                              {downloadingReceiptId === apt._id ? 'Generating...' : '🧾 Download Bill / Receipt'}
                            </button>
                          )}
                        </>
                      ) : (
                        <span className="text-xs text-gray-400 italic py-2">
                          Consultation Completed
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Cancel Confirmation Modal */}
      <ConfirmModal
        open={!!cancelId}
        title="Cancel This Consultation?"
        message="The slot will be released back to the hospital OPD schedule and doctor notified."
        confirmText="Yes, Cancel Booking"
        onConfirm={confirmCancel}
        onCancel={() => setCancelId(null)}
      />

      {/* Reschedule Slot Modal */}
      {reschedAppointment && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-3xl bg-white p-6 sm:p-8 shadow-2xl space-y-6">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-primary">
                Reschedule Visit
              </span>
              <h3 className="text-xl font-extrabold text-gray-900 mt-0.5">
                {reschedAppointment.doctor?.name}
              </h3>
              <p className="text-xs text-gray-500 mt-1">
                Select a new consultation date and time slot from the doctor's active schedule.
              </p>
            </div>

            <SlotPicker
              onChange={handleRescheduleDateSlotChange}
              availableSlots={rescheduleDoctorSlots}
              bookedSlots={rescheduleBookedSlots}
            />

            {newSel.slot ? (
              <div className="text-xs text-emerald-800 bg-emerald-50 p-3 rounded-xl border border-emerald-200 font-medium">
                New Slot: <strong>{newSel.date}</strong> at <strong>{newSel.slot}</strong>
              </div>
            ) : (
              <div className="text-xs text-amber-700 bg-amber-50 p-3 rounded-xl border border-amber-200">
                Please pick a time slot above to proceed.
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setReschedAppointment(null)}
                className="rounded-xl border border-gray-200 px-5 py-2.5 text-xs font-bold text-gray-600 hover:bg-gray-50 transition cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                disabled={!newSel.slot}
                onClick={confirmResched}
                className="rounded-xl bg-primary px-6 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#4b58dd] transition cursor-pointer disabled:opacity-50"
              >
                Confirm Rescheduled Slot
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Prescription View Modal */}
      {viewingAppointment && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 backdrop-blur-xs"
          onClick={() => setViewingAppointment(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 sm:p-8 shadow-2xl space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between pb-4 border-b border-gray-100">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-primary">
                  Official Outpatient Consultation Record
                </span>
                <h3 className="text-xl font-black text-gray-900 mt-1">
                  Prescription Details
                </h3>
                <p className="text-xs text-gray-500">
                  Dr. {viewingAppointment.doctor?.name} · {viewingAppointment.doctor?.speciality}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingAppointment(null)}
                className="h-8 w-8 rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 flex items-center justify-center font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Clinical Overview */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-gray-50 border border-gray-100 space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                  Symptoms & Complaints
                </p>
                <p className="text-xs text-gray-800">
                  {viewingAppointment.prescription?.symptoms || viewingAppointment.reason || 'None reported'}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-blue-50/60 border border-blue-100 space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  Clinical Diagnosis
                </p>
                <p className="text-xs font-semibold text-gray-900">
                  {viewingAppointment.prescription?.diagnosis || 'Under evaluation'}
                </p>
              </div>
            </div>

            {/* Prescribed Medications */}
            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-700">
                Rx Prescribed Medications
              </p>

              {viewingAppointment.prescription?.medicines && viewingAppointment.prescription.medicines.length > 0 ? (
                <div className="space-y-2">
                  {viewingAppointment.prescription.medicines.map((m, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-2xl border border-gray-100 bg-white shadow-2xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-gray-900">
                          {idx + 1}. {m.name}
                        </span>
                        <span className="text-[11px] font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-md">
                          {m.dosage}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-x-4 text-[11px] text-gray-500">
                        <span>Freq: <strong>{m.frequency}</strong></span>
                        <span>Duration: <strong>{m.duration}</strong></span>
                        {m.instructions && <span>Advice: {m.instructions}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-500 italic">No medications recorded.</p>
              )}
            </div>

            {/* Doctor notes & follow up */}
            {(viewingAppointment.prescription?.notes || viewingAppointment.prescription?.followUpDate) && (
              <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200/60 space-y-2 text-xs">
                {viewingAppointment.prescription?.notes && (
                  <p className="text-gray-800">
                    <strong className="text-amber-900">Doctor's Advice:</strong>{' '}
                    {viewingAppointment.prescription.notes}
                  </p>
                )}
                {viewingAppointment.prescription?.followUpDate && (
                  <p className="text-gray-800">
                    <strong className="text-amber-900">Recommended Follow-up:</strong>{' '}
                    {viewingAppointment.prescription.followUpDate}
                  </p>
                )}
              </div>
            )}

            {/* Modal Footer Actions */}
            <div className="flex flex-col sm:flex-row justify-end gap-3 pt-4 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setViewingAppointment(null)}
                className="rounded-xl border border-gray-200 px-5 py-2.5 text-xs font-bold text-gray-600 hover:bg-gray-50 transition cursor-pointer"
              >
                Close View
              </button>
              <button
                type="button"
                disabled={downloadingId === viewingAppointment._id}
                onClick={() => handleDownloadPdf(viewingAppointment._id)}
                className="rounded-xl bg-primary px-6 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#4b58dd] transition cursor-pointer disabled:opacity-50"
              >
                {downloadingId === viewingAppointment._id ? 'Generating PDF...' : '📥 Download Official PDF'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
