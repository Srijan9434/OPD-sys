import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import DoctorNavbar from '../../components/doctor/DoctorNavbar'
import PrescriptionModal from '../../components/doctor/PrescriptionModal'
import PatientHistoryModal from '../../components/doctor/PatientHistoryModal'
import { doctorApi } from '../../api/doctorApi'

export default function DoctorDashboard() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  // Prescription modal state
  const [selectedAppointment, setSelectedAppointment] = useState(null)
  const [isPrescriptionOpen, setIsPrescriptionOpen] = useState(false)

  // History modal state
  const [historyData, setHistoryData] = useState(null)
  const [isHistoryOpen, setIsHistoryOpen] = useState(false)
  const [loadingHistory, setLoadingHistory] = useState(false)

  const fetchDashboard = async () => {
    setLoading(true)
    try {
      const res = await doctorApi.getDashboard()
      if (res.data.success) {
        setData(res.data.data)
      } else {
        toast.error(res.data.message || 'Failed to load dashboard data')
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error connecting to doctor dashboard')
      setData(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDashboard()
  }, [])

  const handleStatusChange = async (id, status, cancelReason = '') => {
    try {
      await doctorApi.updateStatus(id, status, cancelReason)
      toast.success(`Appointment marked as ${status}`)
      fetchDashboard()
    } catch {
      toast.error('Failed to update status')
    }
  }

  const handleMarkPaid = async (id) => {
    try {
      await doctorApi.markPaymentPaid(id)
      toast.success('Cash payment marked as paid')
      fetchDashboard()
    } catch {
      toast.error('Failed to update payment status')
    }
  }

  const handleSavePrescription = async (prescriptionData) => {
    try {
      await doctorApi.savePrescription(selectedAppointment._id, prescriptionData)
      toast.success('Prescription recorded and consultation completed')
      fetchDashboard()
    } catch {
      toast.error('Failed to save prescription')
    }
  }

  const handleViewHistory = async (patientId) => {
    setIsHistoryOpen(true)
    setLoadingHistory(true)
    try {
      const res = await doctorApi.getPatientHistory(patientId)
      if (res.data.success) {
        setHistoryData(res.data.data)
      } else {
        toast.error(res.data.message || 'Could not load patient history')
        setHistoryData(null)
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load patient history')
      setHistoryData(null)
    } finally {
      setLoadingHistory(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen pb-16">
        <DoctorNavbar />
        <div className="py-24 text-center text-sm text-gray-400">
          <span className="inline-block animate-spin mr-2">🌀</span>
          Loading doctor dashboard...
        </div>
      </div>
    )
  }

  const stats = data?.stats || {}
  const todayAppointments = data?.todayAppointments || []

  return (
    <div className="min-h-screen pb-16">
      <DoctorNavbar />

      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary">
            Clinical Console
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mt-1">
            Doctor Dashboard
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Overview of your OPD schedule, patient queue, and consultations.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/doctor/profile"
            className="px-4 py-2 text-xs bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl font-bold transition cursor-pointer"
          >
            Edit Profile & Photo
          </Link>
          <Link
            to="/doctor/availability"
            className="px-4 py-2 text-xs bg-primary/10 text-primary hover:bg-primary/20 rounded-xl font-bold transition cursor-pointer"
          >
            Manage Availability & Leave
          </Link>
          <Link
            to="/doctor/appointments"
            className="px-4 py-2 text-xs bg-primary text-white hover:bg-[#4b58dd] rounded-xl font-bold shadow-xs transition cursor-pointer"
          >
            All Appointments
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Today's Patients</p>
          <h3 className="text-2xl font-bold text-gray-900 mt-2">{stats.todayCount || 0}</h3>
          <span className="text-xs text-primary font-medium mt-1 inline-block">Active queue</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Pending</p>
          <h3 className="text-2xl font-bold text-amber-600 mt-2">{stats.pendingAppointments || 0}</h3>
          <span className="text-xs text-gray-500 mt-1 inline-block">Awaiting consultation</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Completed</p>
          <h3 className="text-2xl font-bold text-green-600 mt-2">{stats.completedAppointments || 0}</h3>
          <span className="text-xs text-gray-500 mt-1 inline-block">Successful visits</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Total Earnings</p>
          <h3 className="text-2xl font-bold text-gray-900 mt-2">₹{stats.totalEarnings || 0}</h3>
          <span className="text-xs text-green-600 font-medium mt-1 inline-block">From paid consultations</span>
        </div>
      </div>

      {/* Today's Queue Section */}
      <div className="bg-white rounded-3xl border border-gray-100 p-6 sm:p-8 shadow-xs mb-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Today's OPD Queue</h2>
            <p className="text-xs text-gray-500">Patients scheduled for today</p>
          </div>
          <span className="text-xs bg-gray-100 text-gray-600 px-3 py-1 rounded-full font-medium">
            {todayAppointments.length} Booked
          </span>
        </div>

        {todayAppointments.length === 0 ? (
          <div className="py-12 text-center text-xs text-gray-400">
            No patients scheduled for today.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-gray-50/80 text-gray-500 text-xs font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Slot</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {todayAppointments.map((apt) => (
                  <tr key={apt._id} className="hover:bg-gray-50/50 transition">
                    <td className="py-3.5 px-4 font-semibold text-gray-800 whitespace-nowrap">{apt.slot}</td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="font-bold text-gray-900">{apt.patient?.name || 'Patient'}</p>
                      <button
                        onClick={() => handleViewHistory(apt.patient?._id)}
                        className="text-xs text-primary hover:underline cursor-pointer"
                      >
                        View History
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-gray-600 max-w-xs truncate">{apt.reason || 'General Checkup'}</td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                            apt.payment?.status === 'paid'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {apt.payment?.status === 'paid' ? 'Paid' : 'Unpaid (Cash)'}
                        </span>
                        {apt.payment?.status !== 'paid' && (
                          <button
                            onClick={() => handleMarkPaid(apt._id)}
                            className="text-xs text-primary underline cursor-pointer"
                          >
                            Mark Paid
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs px-2.5 py-0.5 rounded-full capitalize font-semibold ${
                          apt.status === 'completed'
                            ? 'bg-emerald-50 text-emerald-700'
                            : apt.status === 'confirmed'
                            ? 'bg-blue-50 text-blue-700'
                            : apt.status === 'rejected' || apt.status === 'doctor-unavailable'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {apt.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        {apt.status === 'pending' && (
                          <>
                            <button
                              onClick={() => handleStatusChange(apt._id, 'confirmed')}
                              className="text-xs px-2.5 py-1 bg-primary text-white rounded-lg hover:bg-[#4b58dd] font-semibold cursor-pointer"
                            >
                              Accept
                            </button>
                            <button
                              onClick={() => handleStatusChange(apt._id, 'rejected', 'Slot unavailable')}
                              className="text-xs px-2.5 py-1 border border-rose-200 text-rose-600 rounded-lg hover:bg-rose-50 font-semibold cursor-pointer"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {apt.status !== 'completed' && apt.status !== 'rejected' && apt.status !== 'doctor-unavailable' && (
                          <button
                            onClick={() => {
                              setSelectedAppointment(apt)
                              setIsPrescriptionOpen(true)
                            }}
                            className="text-xs px-2.5 py-1 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 font-semibold cursor-pointer shadow-xs"
                          >
                            Prescribe & Complete
                          </button>
                        )}
                        {apt.status === 'completed' && (
                          <button
                            onClick={() => doctorApi.downloadPrescriptionPDF(apt._id)}
                            className="text-xs px-2.5 py-1 bg-primary/10 text-primary hover:bg-primary/20 rounded-lg font-bold cursor-pointer"
                            title="Download PDF Prescription"
                          >
                            📥 Rx PDF
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Prescription Modal */}
      <PrescriptionModal
        isOpen={isPrescriptionOpen}
        onClose={() => setIsPrescriptionOpen(false)}
        appointment={selectedAppointment}
        onSave={handleSavePrescription}
      />

      {/* Patient History Modal */}
      <PatientHistoryModal
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        data={historyData}
        loading={loadingHistory}
      />
    </div>
  )
}
