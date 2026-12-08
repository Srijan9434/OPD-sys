import React, { useState, useEffect } from 'react'
import {
  FileSpreadsheet,
  Download,
  Calendar,
  Filter,
  User,
  Stethoscope,
  TrendingUp,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Search,
  FileText,
  Receipt,
} from 'lucide-react'
import toast from 'react-hot-toast'
import adminApi, { downloadOpdReport, downloadPrescriptionPDF, downloadReceiptPDF } from '../api/adminApi'

export const OpdReports = () => {
  const [loading, setLoading] = useState(true)
  const [downloading, setDownloading] = useState(false)
  const [report, setReport] = useState(null)
  const [doctors, setDoctors] = useState([])

  // Filters State
  const [filter, setFilter] = useState('today') // 'today' | 'tomorrow' | 'yesterday' | 'this_week' | 'this_month' | 'prev_month' | 'custom' | 'date' | 'month_year'
  const [selectedDoctorId, setSelectedDoctorId] = useState('all')
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0])
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0])
  const [targetDate, setTargetDate] = useState(new Date().toISOString().split('T')[0])
  const [selectedMonth, setSelectedMonth] = useState(String(new Date().getMonth() + 1))
  const [selectedYear, setSelectedYear] = useState(String(new Date().getFullYear()))

  // Search filter for detailed table
  const [searchTerm, setSearchTerm] = useState('')

  // Load Doctors list for dropdown
  useEffect(() => {
    const fetchDoctors = async () => {
      try {
        const res = await adminApi.get('/admin/doctors')
        if (res.data.success && Array.isArray(res.data.data)) {
          setDoctors(res.data.data)
        }
      } catch (err) {
        console.error('Failed to load doctors list:', err)
      }
    }
    fetchDoctors()
  }, [])

  // Fetch report data
  const fetchReport = async () => {
    setLoading(true)
    try {
      const params = {
        filter,
        doctorId: selectedDoctorId,
        startDate,
        endDate,
        date: targetDate,
        month: selectedMonth,
        year: selectedYear,
      }

      const res = await adminApi.get('/admin/reports/opd', { params })
      if (res.data.success) {
        setReport(res.data.data)
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to generate OPD report')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchReport()
  }, [filter, selectedDoctorId])

  const handleApplyCustomFilter = (e) => {
    e.preventDefault()
    fetchReport()
  }

  const handleDownload = async (format) => {
    setDownloading(true)
    try {
      const params = {
        filter,
        doctorId: selectedDoctorId,
        startDate,
        endDate,
        date: targetDate,
        month: selectedMonth,
        year: selectedYear,
      }
      await downloadOpdReport(params, format)
      toast.success(`${format.toUpperCase()} report downloaded successfully`)
    } catch (err) {
      toast.error(err.response?.data?.message || `Failed to download ${format} report`)
    } finally {
      setDownloading(false)
    }
  }

  // Filtered detailed records
  const filteredRecords = (report?.detailedRecords || []).filter((r) => {
    if (!searchTerm.trim()) return true
    const term = searchTerm.toLowerCase()
    return (
      r.patientName.toLowerCase().includes(term) ||
      r.doctorName.toLowerCase().includes(term) ||
      r.speciality.toLowerCase().includes(term) ||
      r.status.toLowerCase().includes(term) ||
      (r.paymentId && r.paymentId.toLowerCase().includes(term))
    )
  })

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-xs">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <span>OPD Reports & Clinical Analytics</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Comprehensive audit, revenue breakdown, doctor performance, and patient statistics across all departments.
          </p>
        </div>

        {/* Download Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => handleDownload('pdf')}
            disabled={downloading || loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition cursor-pointer disabled:opacity-50"
            title="Download formatted executive PDF report"
          >
            <Download className="w-3.5 h-3.5" />
            <span>PDF Report</span>
          </button>

          <button
            onClick={() => handleDownload('excel')}
            disabled={downloading || loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition cursor-pointer disabled:opacity-50"
            title="Download multi-sheet Excel spreadsheet (.xlsx)"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Excel (.xlsx)</span>
          </button>

          <button
            onClick={() => handleDownload('csv')}
            disabled={downloading || loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition cursor-pointer disabled:opacity-50"
            title="Download comma-separated values (CSV)"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* FILTER CONTROLS CARD */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        {/* Quick Date Presets & Doctor Selector */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mr-1 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> Period:
            </span>
            {[
              { id: 'today', label: 'Today' },
              { id: 'tomorrow', label: 'Tomorrow' },
              { id: 'yesterday', label: 'Yesterday' },
              { id: 'this_week', label: 'This Week' },
              { id: 'this_month', label: 'This Month' },
              { id: 'prev_month', label: 'Prev Month' },
              { id: 'custom', label: 'Custom Range' },
              { id: 'date', label: 'Single Date' },
              { id: 'month_year', label: 'Month/Year' },
            ].map((p) => (
              <button
                key={p.id}
                onClick={() => setFilter(p.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${
                  filter === p.id
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Doctor Filter Dropdown */}
          <div className="flex items-center gap-2 min-w-64">
            <span className="text-xs font-semibold text-slate-500 shrink-0 flex items-center gap-1">
              <Stethoscope className="w-3.5 h-3.5 text-indigo-600" /> Doctor:
            </span>
            <select
              value={selectedDoctorId}
              onChange={(e) => setSelectedDoctorId(e.target.value)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-indigo-600 cursor-pointer font-medium"
            >
              <option value="all">All Doctors (Clinic-wide OPD)</option>
              {doctors.map((doc) => (
                <option key={doc._id} value={doc._id}>
                  Dr. {doc.name.replace(/^Dr\.\s*/i, '')} ({doc.speciality})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Dynamic Inputs when Custom Range, Single Date, or Month/Year is active */}
        {(filter === 'custom' || filter === 'date' || filter === 'month_year') && (
          <form onSubmit={handleApplyCustomFilter} className="pt-3 border-t border-slate-100 flex flex-wrap items-end gap-3">
            {filter === 'custom' && (
              <>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">From Date</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 outline-none focus:border-indigo-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">To Date</label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 outline-none focus:border-indigo-600"
                  />
                </div>
              </>
            )}

            {filter === 'date' && (
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Select Specific Date</label>
                <input
                  type="date"
                  required
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 outline-none focus:border-indigo-600"
                />
              </div>
            )}

            {filter === 'month_year' && (
              <>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Month</label>
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 outline-none focus:border-indigo-600"
                  >
                    {[
                      { val: '1', name: 'January' },
                      { val: '2', name: 'February' },
                      { val: '3', name: 'March' },
                      { val: '4', name: 'April' },
                      { val: '5', name: 'May' },
                      { val: '6', name: 'June' },
                      { val: '7', name: 'July' },
                      { val: '8', name: 'August' },
                      { val: '9', name: 'September' },
                      { val: '10', name: 'October' },
                      { val: '11', name: 'November' },
                      { val: '12', name: 'December' },
                    ].map((m) => (
                      <option key={m.val} value={m.val}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Year</label>
                  <input
                    type="number"
                    min="2020"
                    max="2035"
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    className="w-24 text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 outline-none focus:border-indigo-600"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              className="px-4 py-2 text-xs bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-semibold transition cursor-pointer shadow-xs"
            >
              Apply Filter
            </button>
          </form>
        )}
      </div>

      {loading ? (
        <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-slate-500">
          <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-sm font-medium">Computing OPD analytics & generating reports...</p>
        </div>
      ) : report ? (
        <div className="space-y-6">
          {/* Active Period Notice Badge */}
          <div className="flex items-center justify-between text-xs bg-indigo-50/70 border border-indigo-100 p-3 rounded-xl text-indigo-900">
            <span>
              Reporting Period: <strong className="font-bold">{report.period.label}</strong> • Doctor Scope:{' '}
              <strong className="font-bold">{report.selectedDoctor ? `Dr. ${report.selectedDoctor.name}` : 'All Hospital Departments'}</strong>
            </span>
            <span className="text-[11px] text-indigo-600">Generated: {new Date(report.generatedAt).toLocaleTimeString()}</span>
          </div>

          {/* 1. APPOINTMENT STATISTICS & SUMMARY KPIS */}
          <div>
            <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
              1. Appointment & Queue Statistics
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
                <p className="text-[11px] font-medium text-slate-500">Total Visits</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">{report.appointmentStats.total}</p>
                <span className="text-[10px] text-slate-400">
                  {report.appointmentStats.walkInCount || 0} Walk-in • {report.appointmentStats.onlineCount || 0} Online
                </span>
              </div>

              <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-2xs">
                <p className="text-[11px] font-medium text-emerald-700">Completed</p>
                <p className="text-2xl font-bold text-emerald-600 mt-1">{report.appointmentStats.completed}</p>
                <span className="text-[10px] text-emerald-600 font-medium">Consulted & Rx</span>
              </div>

              <div className="bg-white p-4 rounded-xl border border-amber-200 shadow-2xs">
                <p className="text-[11px] font-medium text-amber-700">Pending / Waiting</p>
                <p className="text-2xl font-bold text-amber-600 mt-1">
                  {report.appointmentStats.pending + report.appointmentStats.waiting + report.appointmentStats.confirmed}
                </p>
                <span className="text-[10px] text-amber-600 font-medium">Active Queue</span>
              </div>

              <div className="bg-white p-4 rounded-xl border border-rose-200 shadow-2xs">
                <p className="text-[11px] font-medium text-rose-700">Cancelled</p>
                <p className="text-2xl font-bold text-rose-600 mt-1">{report.appointmentStats.cancelled}</p>
                <span className="text-[10px] text-rose-500">Patient Cancelled</span>
              </div>

              <div className="bg-white p-4 rounded-xl border border-red-200 shadow-2xs">
                <p className="text-[11px] font-medium text-red-700">Rejected</p>
                <p className="text-2xl font-bold text-red-600 mt-1">{report.appointmentStats.rejected}</p>
                <span className="text-[10px] text-red-500">Slot Unavailable</span>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
                <p className="text-[11px] font-medium text-slate-500">Doctor Leave</p>
                <p className="text-2xl font-bold text-slate-700 mt-1">{report.appointmentStats.doctorUnavailable}</p>
                <span className="text-[10px] text-slate-400">Emergency Leave</span>
              </div>
            </div>
          </div>

          {/* 2. FINANCIAL & PATIENT METRICS */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Financial Overview Card */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-emerald-600" /> Financial Statistics
                </h3>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                  Total: ₹{report.financialStats.totalRevenue.toFixed(2)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-slate-50 rounded-xl">
                  <p className="text-[11px] text-slate-500">Paid Consultations</p>
                  <p className="text-lg font-bold text-emerald-600 mt-0.5">{report.financialStats.paidCount} Visits</p>
                  <p className="text-xs text-slate-700 font-semibold">₹{report.financialStats.totalRevenue.toFixed(2)}</p>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl">
                  <p className="text-[11px] text-slate-500">Unpaid / At Counter</p>
                  <p className="text-lg font-bold text-amber-600 mt-0.5">{report.financialStats.unpaidCount} Visits</p>
                  <p className="text-xs text-slate-700 font-semibold">₹{report.financialStats.pendingRevenue.toFixed(2)}</p>
                </div>
              </div>

              {/* Consultation vs Service Revenue Breakdown */}
              <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50/70 p-2.5 rounded-xl border border-slate-100">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Consultation Revenue</span>
                  <span className="font-bold text-slate-800">
                    ₹{(report.financialStats.consultationRevenue || report.financialStats.totalRevenue).toFixed(2)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Diagnostics & Services</span>
                  <span className="font-bold text-indigo-600">
                    ₹{(report.financialStats.serviceRevenue || 0).toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Payment Modes */}
              <div>
                <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2">Revenue By Mode</p>
                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                    <p className="text-[10px] text-slate-400">CASH</p>
                    <p className="text-xs font-bold text-slate-800">₹{report.financialStats.revenueByMode.cash || 0}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                    <p className="text-[10px] text-slate-400">CARD</p>
                    <p className="text-xs font-bold text-slate-800">₹{report.financialStats.revenueByMode.card || 0}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                    <p className="text-[10px] text-slate-400">ONLINE</p>
                    <p className="text-xs font-bold text-slate-800">₹{report.financialStats.revenueByMode.online || 0}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                    <p className="text-[10px] text-slate-400">UPI</p>
                    <p className="text-xs font-bold text-slate-800">₹{report.financialStats.revenueByMode.upi || 0}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Patient Demographics Card */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <User className="w-4 h-4 text-indigo-600" /> Patient Statistics
                </h3>
                <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200">
                  {report.patientStats.totalPatientsInPeriod} Total Patients
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-indigo-50/50 border border-indigo-100 rounded-xl">
                  <p className="text-[11px] text-indigo-800 font-medium">New Registrations</p>
                  <p className="text-2xl font-bold text-indigo-700 mt-1">{report.patientStats.newPatientsCount}</p>
                  <span className="text-[10px] text-indigo-600">First-time Patients</span>
                </div>

                <div className="p-3 bg-purple-50/50 border border-purple-100 rounded-xl">
                  <p className="text-[11px] text-purple-800 font-medium">Returning Patients</p>
                  <p className="text-2xl font-bold text-purple-700 mt-1">{report.patientStats.returningPatientsCount}</p>
                  <span className="text-[10px] text-purple-600">Follow-up Visits</span>
                </div>
              </div>

              <div className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-100">
                <p>
                  💡 <strong>Patient Retention Rate:</strong>{' '}
                  {report.patientStats.totalPatientsInPeriod > 0
                    ? `${Math.round((report.patientStats.returningPatientsCount / report.patientStats.totalPatientsInPeriod) * 100)}%`
                    : 'N/A'}{' '}
                  of patients in this reporting period had prior consultations at this OPD clinic.
                </p>
              </div>
            </div>
          </div>

          {/* 3. DOCTOR-WISE PERFORMANCE TABLE */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-100">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-indigo-600" /> Doctor-Wise Performance & Revenue
              </h3>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Doctor Name</th>
                    <th className="py-3 px-4">Speciality</th>
                    <th className="py-3 px-4">Consultation Fee</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-center">Total Scheduled</th>
                    <th className="py-3 px-4 text-center">Completed</th>
                    <th className="py-3 px-4 text-center">In Queue</th>
                    <th className="py-3 px-4 text-right">Revenue Generated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {report.doctorStats.map((d) => (
                    <tr key={d.doctorId} className="hover:bg-slate-50/50 transition">
                      <td className="py-3.5 px-4 font-bold text-slate-800">
                        Dr. {d.name.replace(/^Dr\.\s*/i, '')}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">{d.speciality}</td>
                      <td className="py-3.5 px-4 font-semibold text-slate-700">₹{d.fee}</td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            d.available
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {d.available ? 'Active' : 'On Leave'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center font-bold text-slate-700">{d.totalAppointments}</td>
                      <td className="py-3.5 px-4 text-center font-bold text-emerald-600">{d.completedConsultations}</td>
                      <td className="py-3.5 px-4 text-center font-semibold text-amber-600">{d.pendingAppointments}</td>
                      <td className="py-3.5 px-4 text-right font-bold text-indigo-700">₹{d.revenueGenerated.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 4. DETAILED APPOINTMENTS AUDIT LOG TABLE */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden space-y-3">
            <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Detailed Appointments Audit Log ({filteredRecords.length} Records)
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Complete breakdown of appointments in this period with live payment IDs and prescription links.
                </p>
              </div>

              {/* Search input */}
              <div className="relative min-w-64">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Filter by patient, doctor, payment ID..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full text-xs pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-indigo-600"
                />
              </div>
            </div>

            <div className="overflow-x-auto max-h-[500px]">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Date & Slot</th>
                    <th className="py-3 px-4">Patient Particulars</th>
                    <th className="py-3 px-4">Consultant</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Payment</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4 text-right">Documents</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredRecords.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-8 text-center text-slate-400">
                        No appointments found matching the selected filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredRecords.map((apt) => (
                      <tr key={apt.appointmentId} className="hover:bg-slate-50/50 transition">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 mb-1">
                            <span
                              className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-md ${
                                apt.source === 'Walk-in'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-indigo-100 text-indigo-700'
                              }`}
                            >
                              {apt.source || 'Online'}
                            </span>
                            {apt.visitId && (
                              <span className="text-[10px] text-slate-400 font-mono">{apt.visitId}</span>
                            )}
                          </div>
                          <p className="font-semibold text-slate-800">{apt.date}</p>
                          <p className="text-[11px] text-indigo-600 font-medium">{apt.slot}</p>
                        </td>

                        <td className="py-3 px-4">
                          <p className="font-bold text-slate-900">{apt.patientName}</p>
                          <p className="text-[11px] text-slate-500">{apt.patientPhone || apt.patientEmail || 'No contact'}</p>
                        </td>

                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-800">Dr. {apt.doctorName.replace(/^Dr\.\s*/i, '')}</p>
                          <p className="text-[11px] text-slate-500">{apt.speciality}</p>
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                              apt.status === 'completed'
                                ? 'bg-emerald-50 text-emerald-700'
                                : apt.status === 'confirmed'
                                ? 'bg-blue-50 text-blue-700'
                                : apt.status === 'waiting'
                                ? 'bg-purple-50 text-purple-700'
                                : apt.status === 'cancelled' || apt.status === 'rejected'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {apt.status}
                          </span>
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                              apt.paymentStatus === 'paid'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {apt.paymentStatus} ({apt.paymentMode})
                          </span>
                        </td>

                        <td className="py-3 px-4 font-bold text-slate-800">₹{apt.amount}</td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            {apt.status === 'completed' && (
                              <button
                                onClick={() => downloadPrescriptionPDF(apt.appointmentId)}
                                className="px-2 py-1 text-[11px] font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-md border border-indigo-200 transition cursor-pointer"
                                title="Download PDF Prescription"
                              >
                                Rx
                              </button>
                            )}
                            {apt.paymentStatus === 'paid' && (
                              <button
                                onClick={() => downloadReceiptPDF(apt.appointmentId)}
                                className="px-2 py-1 text-[11px] font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-md border border-emerald-200 transition cursor-pointer"
                                title="Download Official Bill/Receipt PDF"
                              >
                                Bill
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export default OpdReports

