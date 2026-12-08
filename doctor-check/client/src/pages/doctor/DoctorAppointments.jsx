import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import DoctorNavbar from '../../components/doctor/DoctorNavbar'
import PrescriptionModal from '../../components/doctor/PrescriptionModal'
import { doctorApi } from '../../api/doctorApi'

export default function DoctorAppointments() {
  const navigate = useNavigate()
  const [appointments, setAppointments] = useState([])
  const [loading, setLoading] = useState(true)
  const [filterStatus, setFilterStatus] = useState('')
  const [filterDate, setFilterDate] = useState('')
  const [filterSource, setFilterSource] = useState('')

  // Prescription modal state
  const [selectedAppointment, setSelectedAppointment] = useState(null)
  const [isPrescriptionOpen, setIsPrescriptionOpen] = useState(false)

  const fetchAppointments = async () => {
    setLoading(true)
    try {
      const params = {}
      if (filterStatus) params.status = filterStatus
      if (filterDate) params.date = filterDate
      if (filterSource) params.source = filterSource

      const res = await doctorApi.getAppointments(params)
      if (res.data?.success) {
        setAppointments(res.data.data || [])
      } else {
        toast.error(res.data?.message || 'Failed to fetch appointments')
        setAppointments([])
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to fetch appointments')
      setAppointments([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAppointments()
  }, [filterStatus, filterDate, filterSource])

  const handleStatusChange = async (id, status, cancelReason = '') => {
    try {
      await doctorApi.updateStatus(id, status, cancelReason)
      toast.success(`Appointment marked as ${status}`)
      fetchAppointments()
    } catch {
      toast.error('Failed to update status')
    }
  }

  const handleMarkPaid = async (id) => {
    try {
      await doctorApi.markPaymentPaid(id)
      toast.success('Payment marked as paid')
      fetchAppointments()
    } catch {
      toast.error('Failed to update payment status')
    }
  }

  const handleSavePrescription = async (prescriptionData) => {
    try {
      await doctorApi.savePrescription(selectedAppointment._id, prescriptionData)
      toast.success('Prescription recorded and consultation completed')
      fetchAppointments()
    } catch {
      toast.error('Failed to save prescription')
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <DoctorNavbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xl">📋</span>
              <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
                Doctor Appointments & OPD Visits
              </h1>
            </div>
            <p className="text-xs text-gray-500">
              Manage online bookings, walk-in registrations, clinical vitals, prescriptions, and billing receipts.
            </p>
          </div>

          {/* Quick Action: Register Walk-in */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate('/doctor/walk-in')}
              className="text-xs font-black uppercase tracking-wider px-4 py-2.5 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 transition shadow-xs"
            >
              + Register Walk-in Patient
            </button>
          </div>
        </div>

        {/* Filter controls */}
        <div className="bg-white rounded-3xl p-4 sm:p-5 border border-gray-100 shadow-xs mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="text-xs border border-gray-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:border-indigo-600"
            />

            <select
              value={filterSource}
              onChange={(e) => setFilterSource(e.target.value)}
              className="text-xs border border-gray-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:border-indigo-600 font-medium"
            >
              <option value="">All Types (Online & Walk-in)</option>
              <option value="walk-in">Offline Walk-in OPD</option>
              <option value="online">Online Booking</option>
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="text-xs border border-gray-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:border-indigo-600 font-medium"
            >
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="confirmed">Confirmed</option>
              <option value="waiting">Waiting in Queue</option>
              <option value="in-consultation">In Consultation</option>
              <option value="completed">Completed</option>
              <option value="rejected">Rejected</option>
              <option value="cancelled">Cancelled</option>
              <option value="doctor-unavailable">Doctor Unavailable</option>
            </select>

            {(filterStatus || filterDate || filterSource) && (
              <button
                onClick={() => {
                  setFilterStatus('')
                  setFilterDate('')
                  setFilterSource('')
                }}
                className="text-xs text-indigo-600 font-bold hover:underline cursor-pointer"
              >
                Clear Filters
              </button>
            )}
          </div>

          <span className="text-xs font-bold text-gray-400">Total Visits: {appointments.length}</span>
        </div>

        {/* Appointments Table */}
        <div className="bg-white rounded-3xl border border-gray-100 shadow-xs overflow-hidden">
          {loading ? (
            <div className="py-20 text-center text-xs text-gray-400">
              <span className="inline-block animate-spin mr-2">🌀</span>
              Loading doctor appointments...
            </div>
          ) : appointments.length === 0 ? (
            <div className="py-16 text-center text-xs text-gray-400">
              No appointments match your active filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50/80 text-gray-400 text-[10px] font-bold uppercase tracking-wider border-b border-gray-100">
                  <tr>
                    <th className="py-3 px-4">Visit / Date & Slot</th>
                    <th className="py-3 px-4">Patient Particulars</th>
                    <th className="py-3 px-4">Symptoms / Diagnosis</th>
                    <th className="py-3 px-4">Billing & Payment</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {appointments.map((apt) => {
                    const isWalkIn = apt.source === 'walk-in'
                    const patId = apt.patient?.patientId || `PAT-${String(apt.patient?._id || '').slice(-6).toUpperCase()}`

                    return (
                      <tr key={apt._id} className="hover:bg-gray-50/50 transition">
                        {/* Date & Slot */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 mb-1">
                            <span
                              className={`text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                                isWalkIn
                                  ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                  : 'bg-indigo-100 text-indigo-700 border border-indigo-200'
                              }`}
                            >
                              {isWalkIn ? 'Walk-in' : 'Online'}
                            </span>
                            {apt.visitId && (
                              <span className="text-[10px] text-gray-400 font-mono">{apt.visitId}</span>
                            )}
                          </div>
                          <p className="font-bold text-gray-900">{apt.date}</p>
                          <p className="text-xs font-bold text-indigo-600">{apt.slot}</p>
                        </td>

                        {/* Patient Particulars */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <p className="font-bold text-gray-900">{apt.patient?.name || 'Walk-in Patient'}</p>
                          <p className="text-[11px] text-gray-400">
                            ID: <span className="font-semibold text-gray-600">{patId}</span> •{' '}
                            {apt.patient?.gender || 'N/A'} • {apt.patient?.age ? `${apt.patient.age} Yrs` : ''}
                          </p>
                          <p className="text-[11px] text-gray-500">{apt.patient?.phone || ''}</p>
                          <button
                            onClick={() => navigate(`/doctor/patient-history?patientId=${apt.patient?._id}`)}
                            className="text-[11px] text-indigo-600 hover:underline font-bold cursor-pointer mt-0.5 inline-block"
                          >
                            Medical History ↗
                          </button>
                        </td>

                        {/* Symptoms / Reason */}
                        <td className="py-3.5 px-4 max-w-xs">
                          <p className="text-gray-800 truncate font-medium">{apt.reason || 'General Outpatient Care'}</p>
                          {apt.prescription?.diagnosis && (
                            <p className="text-indigo-700 font-bold text-[11px] truncate mt-0.5">
                              Dx: {apt.prescription.diagnosis}
                            </p>
                          )}
                          {apt.vitals?.bloodPressure && (
                            <span className="text-[10px] text-blue-700 font-semibold bg-blue-50 px-1.5 py-0.5 rounded-md inline-block mt-1">
                              BP: {apt.vitals.bloodPressure}
                            </span>
                          )}
                        </td>

                        {/* Billing & Payment */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-[11px] px-2 py-0.5 rounded-full font-bold uppercase ${
                                apt.bill
                                  ? apt.bill.paymentStatus === 'paid'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : apt.bill.paymentStatus === 'partially-paid'
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-rose-50 text-rose-700'
                                  : apt.payment?.status === 'paid'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {apt.bill
                                ? `${apt.bill.paymentStatus} (₹${apt.bill.finalAmount})`
                                : apt.payment?.status === 'paid'
                                ? 'Paid'
                                : `Unpaid (${apt.payment?.mode || 'cash'})`}
                            </span>

                            {!apt.bill && apt.payment?.status !== 'paid' && (
                              <button
                                onClick={() => handleMarkPaid(apt._id)}
                                className="text-xs text-indigo-600 font-bold underline cursor-pointer"
                              >
                                Mark Paid
                              </button>
                            )}
                          </div>
                          <button
                            onClick={() =>
                              navigate(
                                `/doctor/billing?appointmentId=${apt._id}&patientId=${apt.patient?._id}`
                              )
                            }
                            className="text-[11px] text-emerald-700 hover:underline font-bold block mt-1 cursor-pointer"
                          >
                            + OPD Bill ↗
                          </button>
                        </td>

                        {/* Status */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`text-[11px] px-2.5 py-0.5 rounded-full capitalize font-bold ${
                              apt.status === 'completed'
                                ? 'bg-emerald-50 text-emerald-700'
                                : apt.status === 'confirmed'
                                ? 'bg-blue-50 text-blue-700'
                                : apt.status === 'waiting'
                                ? 'bg-purple-50 text-purple-700'
                                : apt.status === 'in-consultation'
                                ? 'bg-indigo-50 text-indigo-700 font-black'
                                : apt.status === 'rejected' ||
                                  apt.status === 'cancelled' ||
                                  apt.status === 'doctor-unavailable'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {apt.status}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            {apt.status === 'pending' && (
                              <>
                                <button
                                  onClick={() => handleStatusChange(apt._id, 'confirmed')}
                                  className="text-xs px-2.5 py-1 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-bold cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  onClick={() => handleStatusChange(apt._id, 'rejected', 'Slot unavailable')}
                                  className="text-xs px-2.5 py-1 border border-rose-200 text-rose-600 rounded-lg hover:bg-rose-50 font-bold cursor-pointer"
                                >
                                  Reject
                                </button>
                              </>
                            )}

                            {(apt.status === 'confirmed' || apt.status === 'pending') && (
                              <button
                                onClick={() => handleStatusChange(apt._id, 'waiting')}
                                className="text-xs px-2.5 py-1 bg-purple-50 text-purple-700 border border-purple-200 rounded-lg hover:bg-purple-100 font-bold cursor-pointer"
                              >
                                Mark Waiting
                              </button>
                            )}

                            {apt.status === 'waiting' && (
                              <button
                                onClick={() => handleStatusChange(apt._id, 'in-consultation')}
                                className="text-xs px-2.5 py-1 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-lg hover:bg-indigo-100 font-black cursor-pointer"
                              >
                                In Consult
                              </button>
                            )}

                            {apt.status !== 'completed' &&
                              apt.status !== 'rejected' &&
                              apt.status !== 'cancelled' &&
                              apt.status !== 'doctor-unavailable' && (
                                <button
                                  onClick={() => {
                                    setSelectedAppointment(apt)
                                    setIsPrescriptionOpen(true)
                                  }}
                                  className="text-xs px-3 py-1 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 font-bold cursor-pointer shadow-xs"
                                >
                                  Prescribe
                                </button>
                              )}

                            {apt.status === 'completed' && (
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => doctorApi.downloadPrescriptionPDF(apt._id)}
                                  className="text-xs px-2.5 py-1 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-lg font-bold border border-indigo-200 cursor-pointer transition"
                                >
                                  Rx PDF ↗
                                </button>
                                <button
                                  onClick={() => doctorApi.downloadReceiptPDF(apt._id)}
                                  className="text-xs px-2 py-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg font-bold border border-emerald-200 cursor-pointer transition"
                                >
                                  Receipt ↗
                                </button>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      <PrescriptionModal
        isOpen={isPrescriptionOpen}
        onClose={() => setIsPrescriptionOpen(false)}
        appointment={selectedAppointment}
        onSave={handleSavePrescription}
      />
    </div>
  )
}
