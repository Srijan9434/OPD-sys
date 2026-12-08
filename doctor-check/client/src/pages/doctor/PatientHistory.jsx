import React, { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import DoctorNavbar from '../../components/doctor/DoctorNavbar'
import { doctorApi } from '../../api/doctorApi'

export default function PatientHistory() {
  const [searchParams] = useSearchParams()
  const initialPatientId = searchParams.get('patientId') || ''

  const [searchQuery, setSearchQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [patientsList, setPatientsList] = useState([])
  const [selectedPatient, setSelectedPatient] = useState(null)
  const [patientHistory, setPatientHistory] = useState(null)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [filterType, setFilterType] = useState('all') // 'all', 'online', 'walk-in'
  const [expandedVisitId, setExpandedVisitId] = useState(null)

  // Initial load if patientId provided in URL query
  useEffect(() => {
    if (initialPatientId) {
      loadPatientHistory(initialPatientId)
    }
  }, [initialPatientId])

  // Search patients
  const handleSearch = async (e) => {
    e?.preventDefault()
    if (!searchQuery.trim()) {
      setPatientsList([])
      return
    }

    setSearching(true)
    try {
      const res = await doctorApi.searchPatients(searchQuery.trim())
      if (res.data?.success) {
        setPatientsList(res.data.data || [])
        if ((res.data.data || []).length === 0) {
          toast('No patient records found matching this query', { icon: 'ℹ️' })
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error searching patient records')
    } finally {
      setSearching(false)
    }
  }

  // Load complete history for chosen patient
  const loadPatientHistory = async (patientId) => {
    setLoadingHistory(true)
    try {
      const res = await doctorApi.getPatientHistory(patientId)
      if (res.data?.success) {
        setSelectedPatient(res.data.data.patient)
        setPatientHistory(res.data.data)
        setPatientsList([])
        // Expand the most recent visit by default
        if (res.data.data.visits && res.data.data.visits.length > 0) {
          setExpandedVisitId(res.data.data.visits[0]._id)
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load patient medical history')
    } finally {
      setLoadingHistory(false)
    }
  }

  // Filter visits
  const filteredVisits = (patientHistory?.visits || []).filter((v) => {
    if (filterType === 'all') return true
    if (filterType === 'walk-in') return v.source === 'walk-in'
    if (filterType === 'online') return v.source !== 'walk-in'
    return true
  })

  // Download PDF handlers
  const handleDownloadPrescription = async (visitId) => {
    try {
      toast.loading('Preparing prescription PDF...', { id: 'pdf' })
      await doctorApi.downloadPrescriptionPDF(visitId)
      toast.success('Prescription downloaded successfully', { id: 'pdf' })
    } catch (err) {
      toast.error('Prescription PDF is not yet available for this visit', { id: 'pdf' })
    }
  }

  const handleDownloadReceipt = async (visitId) => {
    try {
      toast.loading('Preparing billing receipt PDF...', { id: 'pdf-bill' })
      await doctorApi.downloadReceiptPDF(visitId)
      toast.success('Receipt downloaded successfully', { id: 'pdf-bill' })
    } catch (err) {
      toast.error('Receipt PDF is not available or unpaid', { id: 'pdf-bill' })
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <DoctorNavbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xl">📂</span>
            <h1 className="text-2xl font-black text-gray-900 tracking-tight">Complete Patient Medical History</h1>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
              EHR & Timeline
            </span>
          </div>
          <p className="text-xs text-gray-500">
            Search patients to access their longitudinal outpatient consultations, vitals, prescriptions, and billing.
          </p>
        </div>

        {/* SEARCH BAR */}
        <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-xs mb-6">
          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1 relative">
              <input
                type="text"
                placeholder="Search patient by Name, Mobile Number, or Patient ID (e.g. PAT-98214)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-xs rounded-2xl border border-gray-200 bg-gray-50/50 px-4 py-3 focus:bg-white focus:border-indigo-600 focus:outline-none font-medium"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-3 text-gray-400 hover:text-gray-600 text-xs"
                >
                  ✕
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={searching || !searchQuery.trim()}
              className="text-xs font-bold px-6 py-3 rounded-2xl bg-indigo-600 text-white hover:bg-indigo-700 transition cursor-pointer flex items-center justify-center gap-2 shadow-sm"
            >
              {searching ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Searching...
                </>
              ) : (
                'Find Patient'
              )}
            </button>
          </form>

          {/* Search Results List */}
          {patientsList.length > 0 && (
            <div className="mt-4 pt-4 border-t border-gray-100 space-y-2">
              <p className="text-xs font-bold text-gray-700">Found {patientsList.length} matching patient(s):</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {patientsList.map((p) => (
                  <div
                    key={p._id}
                    onClick={() => loadPatientHistory(p._id)}
                    className="p-4 rounded-2xl border border-gray-200 bg-gray-50/40 hover:border-indigo-500 hover:bg-indigo-50/30 transition cursor-pointer flex items-center justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black text-gray-900">{p.name}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                          {p.patientId || `PAT-${String(p._id).slice(-6).toUpperCase()}`}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        Phone: <span className="font-semibold text-gray-700">{p.phone || 'N/A'}</span> • Age:{' '}
                        {p.age || 'N/A'} • {p.gender || 'N/A'}
                      </p>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        Total OPD Visits: <span className="font-bold text-indigo-600">{p.totalVisits}</span>
                        {p.lastVisitDate ? ` • Last Visit: ${p.lastVisitDate}` : ''}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-indigo-600">Open History →</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* LOADING STATE */}
        {loadingHistory && (
          <div className="bg-white rounded-3xl p-12 text-center border border-gray-100">
            <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mx-auto mb-3" />
            <p className="text-xs font-bold text-gray-500">Retrieving patient medical timeline & records...</p>
          </div>
        )}

        {/* PATIENT PROFILE CARD & TIMELINE */}
        {!loadingHistory && selectedPatient && (
          <div className="space-y-6">
            {/* 1. Patient Profile Header Card */}
            <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-xs">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-100 pb-5">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-black text-2xl shadow-md shadow-indigo-200">
                    {selectedPatient.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-xl font-black text-gray-900">{selectedPatient.name}</h2>
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {selectedPatient.patientId || `PAT-${String(selectedPatient._id).slice(-6).toUpperCase()}`}
                      </span>
                      {selectedPatient.isWalkIn && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                          Walk-in Registered
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      {selectedPatient.gender || 'Patient'} • Age: {selectedPatient.age || 'N/A'} Yrs
                      {selectedPatient.dateOfBirth ? ` (DOB: ${selectedPatient.dateOfBirth})` : ''}
                    </p>
                  </div>
                </div>

                {/* Key Metrics */}
                <div className="flex items-center gap-4 self-start md:self-auto">
                  <div className="px-4 py-2 rounded-2xl bg-indigo-50/70 border border-indigo-100 text-center">
                    <p className="text-[10px] font-bold text-indigo-600 uppercase">Total OPD Visits</p>
                    <p className="text-lg font-black text-indigo-900">
                      {selectedPatient.totalVisits || patientHistory?.visits?.length || 0}
                    </p>
                  </div>
                  <div className="px-4 py-2 rounded-2xl bg-emerald-50/70 border border-emerald-100 text-center">
                    <p className="text-[10px] font-bold text-emerald-600 uppercase">Last Visit</p>
                    <p className="text-xs font-black text-emerald-900 mt-1">
                      {selectedPatient.lastVisitDate || 'N/A'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Patient Contact & Registration Particulars */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 text-xs">
                <div>
                  <span className="text-gray-400 font-semibold block text-[11px]">Contact Mobile</span>
                  <span className="font-bold text-gray-800">{selectedPatient.phone || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-gray-400 font-semibold block text-[11px]">Email Address</span>
                  <span className="font-bold text-gray-800 truncate block">{selectedPatient.email || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-gray-400 font-semibold block text-[11px]">Registered On</span>
                  <span className="font-bold text-gray-800">
                    {selectedPatient.createdAt ? new Date(selectedPatient.createdAt).toLocaleDateString() : 'N/A'}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 font-semibold block text-[11px]">Residential Address</span>
                  <span className="font-bold text-gray-800 truncate block">{selectedPatient.address || 'N/A'}</span>
                </div>
              </div>
            </div>

            {/* 2. Timeline Controls & Filter */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-sm font-black uppercase tracking-wider text-gray-900 flex items-center gap-2">
                <span>⏱️</span> Chronological Consultation Timeline ({filteredVisits.length})
              </h3>

              {/* Type Filter */}
              <div className="flex items-center gap-1.5 p-1 bg-white rounded-xl border border-gray-200 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setFilterType('all')}
                  className={`text-xs font-bold px-3 py-1.5 rounded-lg transition ${
                    filterType === 'all' ? 'bg-indigo-600 text-white shadow-xs' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  All Visits
                </button>
                <button
                  type="button"
                  onClick={() => setFilterType('walk-in')}
                  className={`text-xs font-bold px-3 py-1.5 rounded-lg transition ${
                    filterType === 'walk-in'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Walk-in OPD
                </button>
                <button
                  type="button"
                  onClick={() => setFilterType('online')}
                  className={`text-xs font-bold px-3 py-1.5 rounded-lg transition ${
                    filterType === 'online'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Online Appointments
                </button>
              </div>
            </div>

            {/* 3. Chronological Visits Timeline */}
            {filteredVisits.length === 0 ? (
              <div className="bg-white rounded-3xl p-10 text-center border border-gray-100">
                <p className="text-xs font-bold text-gray-500">No visits recorded for the selected filter.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredVisits.map((visit, index) => {
                  const isExpanded = expandedVisitId === visit._id
                  const isWalkIn = visit.source === 'walk-in'
                  const rxMedsCount = visit.prescription?.medicines?.length || 0
                  const rxInvsCount = visit.prescription?.investigations?.length || 0
                  const billAmt = visit.bill ? visit.bill.finalAmount : visit.payment?.amount || 0
                  const billStatus = visit.bill ? visit.bill.paymentStatus : visit.payment?.status || 'pending'

                  return (
                    <div
                      key={visit._id}
                      className="bg-white rounded-3xl border border-gray-100 shadow-xs overflow-hidden transition"
                    >
                      {/* Timeline Header Row */}
                      <div
                        onClick={() => setExpandedVisitId(isExpanded ? null : visit._id)}
                        className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer hover:bg-gray-50/50 transition"
                      >
                        <div className="flex items-start gap-4">
                          <div
                            className={`w-10 h-10 rounded-2xl flex items-center justify-center font-black text-sm shrink-0 ${
                              isWalkIn ? 'bg-amber-100 text-amber-800' : 'bg-indigo-100 text-indigo-800'
                            }`}
                          >
                            #{filteredVisits.length - index}
                          </div>

                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-black text-gray-900">
                                {visit.date} • {visit.slot}
                              </span>
                              <span
                                className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                                  isWalkIn
                                    ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                    : 'bg-indigo-100 text-indigo-700 border border-indigo-200'
                                }`}
                              >
                                {isWalkIn ? 'Walk-in Consultation' : 'Online Appointment'}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  visit.status === 'completed'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : visit.status === 'cancelled'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-blue-100 text-blue-800'
                                }`}
                              >
                                {visit.status.toUpperCase()}
                              </span>
                            </div>

                            <p className="text-xs text-gray-500 mt-1">
                              Attending Doctor:{' '}
                              <span className="font-bold text-gray-800">
                                Dr. {visit.doctor?.name?.replace(/^Dr\.\s*/i, '') || 'Assigned Specialist'}
                              </span>{' '}
                              ({visit.doctor?.speciality || 'General Medicine'}) • Visit ID:{' '}
                              <span className="font-semibold">{visit.visitId || visit._id}</span>
                            </p>

                            <p className="text-xs text-indigo-700 font-bold mt-1">
                              Diagnosis:{' '}
                              <span className="font-medium text-gray-800">
                                {visit.prescription?.diagnosis || visit.reason || 'General Outpatient Evaluation'}
                              </span>
                            </p>
                          </div>
                        </div>

                        {/* Quick summary chips */}
                        <div className="flex items-center gap-2 self-start md:self-auto shrink-0 flex-wrap">
                          <span className="text-[11px] font-bold px-2.5 py-1 rounded-xl bg-gray-100 text-gray-700">
                            💊 {rxMedsCount} Meds
                          </span>
                          {rxInvsCount > 0 && (
                            <span className="text-[11px] font-bold px-2.5 py-1 rounded-xl bg-sky-100 text-sky-800">
                              🔬 {rxInvsCount} Tests
                            </span>
                          )}
                          <span className="text-[11px] font-bold px-2.5 py-1 rounded-xl bg-emerald-100 text-emerald-800">
                            ₹{billAmt} ({billStatus.toUpperCase()})
                          </span>
                          <span className="text-gray-400 font-bold text-sm ml-2">
                            {isExpanded ? '▲' : '▼'}
                          </span>
                        </div>
                      </div>

                      {/* EXPANDED VISIT DETAILS */}
                      {isExpanded && (
                        <div className="border-t border-gray-100 p-6 bg-slate-50/50 space-y-5">
                          {/* 1. Recorded Vitals */}
                          {visit.vitals && Object.values(visit.vitals).some(Boolean) && (
                            <div className="rounded-2xl border border-blue-100 bg-blue-50/40 p-4">
                              <h4 className="text-[11px] font-black uppercase tracking-wider text-blue-900 mb-2">
                                Clinical Vitals Recorded at Visit
                              </h4>
                              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3 text-xs">
                                <div>
                                  <span className="text-gray-500 text-[10px] block">BP</span>
                                  <span className="font-bold text-gray-900">{visit.vitals.bloodPressure || '-'}</span>
                                </div>
                                <div>
                                  <span className="text-gray-500 text-[10px] block">Pulse</span>
                                  <span className="font-bold text-gray-900">
                                    {visit.vitals.pulseRate ? `${visit.vitals.pulseRate} bpm` : '-'}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-gray-500 text-[10px] block">Temp</span>
                                  <span className="font-bold text-gray-900">
                                    {visit.vitals.temperature ? `${visit.vitals.temperature} °F` : '-'}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-gray-500 text-[10px] block">SpO2</span>
                                  <span className="font-bold text-gray-900">
                                    {visit.vitals.spO2 ? `${visit.vitals.spO2} %` : '-'}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-gray-500 text-[10px] block">Weight</span>
                                  <span className="font-bold text-gray-900">
                                    {visit.vitals.weight ? `${visit.vitals.weight} kg` : '-'}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-gray-500 text-[10px] block">Height</span>
                                  <span className="font-bold text-gray-900">
                                    {visit.vitals.height ? `${visit.vitals.height} cm` : '-'}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-gray-500 text-[10px] block">BMI</span>
                                  <span className="font-bold text-blue-700">
                                    {visit.vitals.bmi ? `${visit.vitals.bmi} kg/m²` : '-'}
                                  </span>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* 2. Clinical Notes & Assessment */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
                              <span className="text-[10px] font-black uppercase tracking-wider text-indigo-700 block mb-1">
                                Presenting Symptoms & Complaints
                              </span>
                              <p className="text-xs text-gray-800 font-medium">
                                {visit.clinicalInfo?.chiefComplaints ||
                                  visit.prescription?.symptoms ||
                                  visit.reason ||
                                  'Standard outpatient review'}
                                {visit.clinicalInfo?.symptomsDuration
                                  ? ` (${visit.clinicalInfo.symptomsDuration})`
                                  : ''}
                              </p>
                              {visit.clinicalInfo?.allergies && (
                                <p className="text-[11px] text-rose-600 font-bold mt-2">
                                  Allergies: {visit.clinicalInfo.allergies}
                                </p>
                              )}
                            </div>

                            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
                              <span className="text-[10px] font-black uppercase tracking-wider text-indigo-700 block mb-1">
                                Clinical Notes & Physical Exam
                              </span>
                              <p className="text-xs text-gray-800">
                                {visit.prescription?.clinicalNotes ||
                                  visit.clinicalInfo?.clinicalExamination ||
                                  'Evaluated and prescribed appropriate medications.'}
                              </p>
                            </div>
                          </div>

                          {/* 3. Prescribed Medicines */}
                          {visit.prescription?.medicines && visit.prescription.medicines.length > 0 && (
                            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
                              <span className="text-[10px] font-black uppercase tracking-wider text-indigo-700 block mb-2">
                                Prescribed Medications ({visit.prescription.medicines.length})
                              </span>
                              <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                  <thead>
                                    <tr className="border-b border-gray-100 text-[10px] font-bold text-gray-400 uppercase">
                                      <th className="pb-2">#</th>
                                      <th className="pb-2">Medicine Name & Strength</th>
                                      <th className="pb-2">Dosage / Unit</th>
                                      <th className="pb-2">Frequency</th>
                                      <th className="pb-2">Duration</th>
                                      <th className="pb-2">Food & Instructions</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-gray-50">
                                    {visit.prescription.medicines.map((m, mIdx) => (
                                      <tr key={mIdx} className="hover:bg-gray-50/50">
                                        <td className="py-2 text-gray-400 font-bold">{mIdx + 1}</td>
                                        <td className="py-2 font-bold text-gray-900">
                                          {m.name} {m.strength ? `(${m.strength})` : ''}
                                        </td>
                                        <td className="py-2 text-gray-700">
                                          {m.dosage} {m.unit}
                                        </td>
                                        <td className="py-2 text-gray-700">{m.frequency}</td>
                                        <td className="py-2 text-gray-700">{m.duration}</td>
                                        <td className="py-2 text-gray-700">
                                          {[m.foodTiming, m.instructions].filter(Boolean).join(' • ')}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          )}

                          {/* 4. Recommended Investigations */}
                          {visit.prescription?.investigations && visit.prescription.investigations.length > 0 && (
                            <div className="bg-sky-50/40 p-4 rounded-2xl border border-sky-100">
                              <span className="text-[10px] font-black uppercase tracking-wider text-sky-900 block mb-2">
                                Recommended Diagnostic Tests & Investigations (
                                {visit.prescription.investigations.length})
                              </span>
                              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                                {visit.prescription.investigations.map((inv, iIdx) => (
                                  <div key={iIdx} className="p-3 bg-white rounded-xl border border-sky-100 shadow-xs">
                                    <div className="flex items-center justify-between mb-1">
                                      <span className="font-bold text-gray-900">{inv.testName}</span>
                                      <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-md bg-sky-100 text-sky-700">
                                        {inv.category || 'Test'}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-gray-600">
                                      {[inv.bodyPartOrDetails, inv.viewSpecification].filter(Boolean).join(' - ') ||
                                        'Routine'}
                                    </p>
                                    {inv.instructions && (
                                      <p className="text-[10px] text-sky-700 mt-1 italic">Note: {inv.instructions}</p>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* 5. Doctor Advice & Follow-Up */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
                              <span className="text-[10px] font-black uppercase tracking-wider text-gray-500 block mb-1">
                                Physician's Advice
                              </span>
                              <p className="text-xs text-gray-800">
                                {visit.prescription?.advice ||
                                  visit.prescription?.notes ||
                                  'Rest and take prescribed medications.'}
                              </p>
                            </div>

                            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
                              <span className="text-[10px] font-black uppercase tracking-wider text-gray-500 block mb-1">
                                Recommended Follow-Up
                              </span>
                              <p className="text-xs font-bold text-indigo-700">
                                {visit.prescription?.followUpDate || 'As needed / within 7 days'}
                              </p>
                            </div>
                          </div>

                          {/* 6. PDF Actions & Download */}
                          <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-200">
                            <button
                              type="button"
                              onClick={() => handleDownloadPrescription(visit._id)}
                              className="text-xs font-bold px-4 py-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 transition cursor-pointer flex items-center gap-1.5 shadow-xs"
                            >
                              <span>📄</span> Download Prescription PDF
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDownloadReceipt(visit._id)}
                              className="text-xs font-bold px-4 py-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition cursor-pointer flex items-center gap-1.5 shadow-xs"
                            >
                              <span>🧾</span> Download Bill Receipt PDF
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* Empty State when no patient loaded */}
        {!loadingHistory && !selectedPatient && (
          <div className="bg-white rounded-3xl p-12 text-center border border-gray-100 shadow-xs">
            <div className="w-16 h-16 rounded-3xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-3xl mx-auto mb-4">
              🗂️
            </div>
            <h3 className="text-base font-black text-gray-900 mb-1">Search or Select a Patient</h3>
            <p className="text-xs text-gray-500 max-w-md mx-auto mb-6">
              Enter a patient's mobile phone number or Patient ID above to view their longitudinal medical record, past
              diagnoses, and prescription history.
            </p>
          </div>
        )}
      </main>
    </div>
  )
}

