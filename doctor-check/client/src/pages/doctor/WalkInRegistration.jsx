import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import DoctorNavbar from '../../components/doctor/DoctorNavbar'
import PrescriptionModal from '../../components/doctor/PrescriptionModal'
import { doctorApi } from '../../api/doctorApi'

export default function WalkInRegistration() {
  const navigate = useNavigate()

  // Existing patient search state
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [selectedPatient, setSelectedPatient] = useState(null)

  // New patient registration form state
  const [patientData, setPatientData] = useState({
    name: '',
    phone: '',
    age: '',
    dateOfBirth: '',
    gender: 'Male',
    email: '',
    address: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    emergencyContactRelation: '',
  })

  // Visit details
  const [reason, setReason] = useState('')
  const [status, setStatus] = useState('waiting')
  const [submitting, setSubmitting] = useState(false)

  // Active consultation modal for newly registered walk-in visit
  const [activeVisit, setActiveVisit] = useState(null)
  const [isConsultModalOpen, setIsConsultModalOpen] = useState(false)

  // Search existing patients
  const handleSearch = async (e) => {
    e?.preventDefault()
    if (!searchQuery.trim()) {
      setSearchResults([])
      return
    }

    setSearching(true)
    try {
      const res = await doctorApi.searchPatients(searchQuery.trim())
      if (res.data?.success) {
        setSearchResults(res.data.data || [])
        if ((res.data.data || []).length === 0) {
          toast('No existing patient found. You can register as a new patient.', {
            icon: 'ℹ️',
          })
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error searching patient records')
    } finally {
      setSearching(false)
    }
  }

  // Select an existing patient
  const handleSelectPatient = (patient) => {
    setSelectedPatient(patient)
    setSearchResults([])
    setSearchQuery('')
    toast.success(`Selected existing patient: ${patient.name} (${patient.patientId || patient._id})`)
  }

  // Clear selected patient to register new
  const handleClearSelection = () => {
    setSelectedPatient(null)
  }

  // Handle form submission
  const handleRegister = async (immediateConsultation = false) => {
    if (!selectedPatient && (!patientData.name || !patientData.name.trim())) {
      toast.error('Patient full name is required for registration')
      return
    }

    setSubmitting(true)
    try {
      const payload = {
        patientId: selectedPatient ? (selectedPatient.patientId || selectedPatient._id) : undefined,
        name: selectedPatient ? selectedPatient.name : patientData.name.trim(),
        phone: selectedPatient ? selectedPatient.phone : patientData.phone.trim(),
        age: selectedPatient ? selectedPatient.age : patientData.age,
        dateOfBirth: selectedPatient ? selectedPatient.dateOfBirth : patientData.dateOfBirth,
        gender: selectedPatient ? selectedPatient.gender : patientData.gender,
        email: selectedPatient ? selectedPatient.email : patientData.email.trim(),
        address: selectedPatient ? selectedPatient.address : patientData.address.trim(),
        emergencyContact: {
          name: patientData.emergencyContactName,
          phone: patientData.emergencyContactPhone,
          relation: patientData.emergencyContactRelation,
        },
        reason: reason.trim() || 'Walk-in OPD Consultation',
        status: immediateConsultation ? 'in-consultation' : status,
      }

      const res = await doctorApi.registerWalkIn(payload)
      if (res.data?.success) {
        const visit = res.data.data
        toast.success(`Walk-in visit created! Visit ID: ${visit.visitId}`)

        if (immediateConsultation) {
          setActiveVisit(visit)
          setIsConsultModalOpen(true)
        } else {
          // Reset form and allow doctor to view in appointments
          setSelectedPatient(null)
          setPatientData({
            name: '',
            phone: '',
            age: '',
            dateOfBirth: '',
            gender: 'Male',
            email: '',
            address: '',
            emergencyContactName: '',
            emergencyContactPhone: '',
            emergencyContactRelation: '',
          })
          setReason('')
          navigate('/doctor/appointments')
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to register walk-in patient')
    } finally {
      setSubmitting(false)
    }
  }

  // Handle saving consultation from modal
  const handleSaveConsultation = async (consultData) => {
    if (!activeVisit) return
    try {
      const res = await doctorApi.savePrescription(activeVisit._id, consultData)
      if (res.data?.success) {
        toast.success('Consultation & Prescription saved successfully!')
        setIsConsultModalOpen(false)
        navigate('/doctor/appointments')
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error saving consultation')
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <DoctorNavbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Page Header */}
        <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xl">🚶‍♂️</span>
              <h1 className="text-2xl font-black text-gray-900 tracking-tight">Register Walk-in Patient</h1>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                Offline OPD
              </span>
            </div>
            <p className="text-xs text-gray-500">
              Direct physical arrival registration without requiring the patient to create an online account.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/doctor/appointments')}
            className="text-xs font-bold text-gray-600 hover:text-indigo-600 px-3 py-2 rounded-xl bg-white border border-gray-200 transition"
          >
            ← View OPD Appointments
          </button>
        </div>

        {/* STEP 1: EXISTING PATIENT DETECTION & LOOKUP */}
        <div className="mb-6 bg-white rounded-3xl p-6 border border-gray-100 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-black uppercase tracking-wider text-gray-900 flex items-center gap-2">
                <span>🔍</span> Check Existing Patient Records
              </h2>
              <p className="text-xs text-gray-400">
                Search by Mobile Number, Patient ID (PAT-...), or Patient Name to avoid duplicates.
              </p>
            </div>
          </div>

          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1 relative">
              <input
                type="text"
                placeholder="Enter Mobile Number (e.g. 9876543210) or Patient ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-xs rounded-2xl border border-gray-200 bg-gray-50/50 px-4 py-3 focus:bg-white focus:border-indigo-600 focus:outline-none font-medium"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('')
                    setSearchResults([])
                  }}
                  className="absolute right-3 top-3 text-gray-400 hover:text-gray-600 text-xs"
                >
                  ✕
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={searching || !searchQuery.trim()}
              className="text-xs font-bold px-6 py-3 rounded-2xl bg-indigo-600 text-white hover:bg-indigo-700 transition cursor-pointer flex items-center justify-center gap-2 shrink-0 shadow-sm"
            >
              {searching ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Searching...
                </>
              ) : (
                'Search Records'
              )}
            </button>
          </form>

          {/* Search Results Display */}
          {searchResults.length > 0 && (
            <div className="mt-4 pt-4 border-t border-gray-100 space-y-2">
              <p className="text-xs font-bold text-gray-700">Found {searchResults.length} existing patient(s):</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {searchResults.map((patient) => (
                  <div
                    key={patient._id}
                    className="p-4 rounded-2xl border border-indigo-100 bg-indigo-50/30 flex items-center justify-between hover:bg-indigo-50/70 transition"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-gray-900">{patient.name}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                          {patient.patientId || `PAT-${String(patient._id).slice(-6).toUpperCase()}`}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        Phone: <span className="font-semibold text-gray-700">{patient.phone || 'N/A'}</span> • Age:{' '}
                        {patient.age || 'N/A'} • {patient.gender || 'N/A'}
                      </p>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        Total Past OPD Visits: <span className="font-bold text-indigo-600">{patient.totalVisits}</span>
                        {patient.lastVisitDate ? ` • Last: ${patient.lastVisitDate}` : ''}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectPatient(patient)}
                      className="text-xs font-bold px-3 py-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 transition cursor-pointer shrink-0 shadow-xs"
                    >
                      Select Patient ✓
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Selected Patient Banner */}
          {selectedPatient && (
            <div className="mt-4 p-4 rounded-2xl border-2 border-emerald-500 bg-emerald-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-bold text-lg">
                  ✓
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-black text-gray-900">{selectedPatient.name}</h3>
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      Existing Patient Linked
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 mt-0.5">
                    ID: <span className="font-bold">{selectedPatient.patientId || selectedPatient._id}</span> • Phone:{' '}
                    {selectedPatient.phone || 'N/A'} • Age: {selectedPatient.age || 'N/A'} ({selectedPatient.gender})
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClearSelection}
                className="text-xs font-bold text-rose-600 hover:text-rose-800 border border-rose-200 px-3 py-1.5 rounded-xl bg-white transition cursor-pointer self-start sm:self-auto"
              >
                Change / Deselect
              </button>
            </div>
          )}
        </div>

        {/* STEP 2: PATIENT PARTICULARS & VISIT DETAILS */}
        <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-xs">
          <h2 className="text-sm font-black uppercase tracking-wider text-gray-900 mb-4 flex items-center gap-2">
            <span>📝</span> Patient Demographics & OPD Visit Information
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mb-6">
            {/* Full Name */}
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Full Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                disabled={Boolean(selectedPatient)}
                placeholder="Patient Full Name"
                value={selectedPatient ? selectedPatient.name : patientData.name}
                onChange={(e) => setPatientData({ ...patientData, name: e.target.value })}
                className="w-full text-xs rounded-xl border border-gray-200 bg-white p-3 font-semibold focus:border-indigo-600 focus:outline-none disabled:bg-gray-100 disabled:text-gray-600"
              />
            </div>

            {/* Mobile Number */}
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Mobile Contact</label>
              <input
                type="tel"
                disabled={Boolean(selectedPatient)}
                placeholder="10-digit mobile number"
                value={selectedPatient ? selectedPatient.phone : patientData.phone}
                onChange={(e) => setPatientData({ ...patientData, phone: e.target.value })}
                className="w-full text-xs rounded-xl border border-gray-200 bg-white p-3 focus:border-indigo-600 focus:outline-none disabled:bg-gray-100 disabled:text-gray-600"
              />
            </div>

            {/* Age */}
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Age (Years)</label>
              <input
                type="number"
                disabled={Boolean(selectedPatient)}
                placeholder="Age in years"
                value={selectedPatient ? (selectedPatient.age || '') : patientData.age}
                onChange={(e) => setPatientData({ ...patientData, age: e.target.value })}
                className="w-full text-xs rounded-xl border border-gray-200 bg-white p-3 focus:border-indigo-600 focus:outline-none disabled:bg-gray-100 disabled:text-gray-600"
              />
            </div>

            {/* Gender */}
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Gender</label>
              <select
                disabled={Boolean(selectedPatient)}
                value={selectedPatient ? selectedPatient.gender : patientData.gender}
                onChange={(e) => setPatientData({ ...patientData, gender: e.target.value })}
                className="w-full text-xs rounded-xl border border-gray-200 bg-white p-3 font-medium focus:border-indigo-600 focus:outline-none disabled:bg-gray-100"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            {/* Date of Birth */}
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Date of Birth (Optional)</label>
              <input
                type="date"
                disabled={Boolean(selectedPatient)}
                value={selectedPatient ? (selectedPatient.dateOfBirth || '') : patientData.dateOfBirth}
                onChange={(e) => setPatientData({ ...patientData, dateOfBirth: e.target.value })}
                className="w-full text-xs rounded-xl border border-gray-200 bg-white p-3 focus:border-indigo-600 focus:outline-none disabled:bg-gray-100"
              />
            </div>

            {/* Email */}
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Email Address (Optional)</label>
              <input
                type="email"
                disabled={Boolean(selectedPatient)}
                placeholder="patient@example.com (optional)"
                value={selectedPatient ? (selectedPatient.email || '') : patientData.email}
                onChange={(e) => setPatientData({ ...patientData, email: e.target.value })}
                className="w-full text-xs rounded-xl border border-gray-200 bg-white p-3 focus:border-indigo-600 focus:outline-none disabled:bg-gray-100"
              />
            </div>

            {/* Address */}
            <div className="sm:col-span-2 md:col-span-3">
              <label className="block text-xs font-bold text-gray-700 mb-1">Residential Address</label>
              <input
                type="text"
                disabled={Boolean(selectedPatient)}
                placeholder="Street address, city, state"
                value={selectedPatient ? (selectedPatient.address || '') : patientData.address}
                onChange={(e) => setPatientData({ ...patientData, address: e.target.value })}
                className="w-full text-xs rounded-xl border border-gray-200 bg-white p-3 focus:border-indigo-600 focus:outline-none disabled:bg-gray-100"
              />
            </div>

            {/* Emergency Contact */}
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Emergency Contact Name</label>
              <input
                type="text"
                placeholder="Relative / Guardian Name"
                value={patientData.emergencyContactName}
                onChange={(e) => setPatientData({ ...patientData, emergencyContactName: e.target.value })}
                className="w-full text-xs rounded-xl border border-gray-200 bg-white p-3 focus:border-indigo-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Emergency Phone</label>
              <input
                type="tel"
                placeholder="Emergency contact phone"
                value={patientData.emergencyContactPhone}
                onChange={(e) => setPatientData({ ...patientData, emergencyContactPhone: e.target.value })}
                className="w-full text-xs rounded-xl border border-gray-200 bg-white p-3 focus:border-indigo-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Relationship</label>
              <input
                type="text"
                placeholder="e.g. Spouse, Father, Guardian"
                value={patientData.emergencyContactRelation}
                onChange={(e) => setPatientData({ ...patientData, emergencyContactRelation: e.target.value })}
                className="w-full text-xs rounded-xl border border-gray-200 bg-white p-3 focus:border-indigo-600 focus:outline-none"
              />
            </div>
          </div>

          {/* VISIT COMPLAINTS & INITIAL STATUS */}
          <div className="pt-4 border-t border-gray-100 grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-gray-800 mb-1">
                Reason for Visit / Presenting Complaints
              </label>
              <textarea
                rows="2"
                placeholder="e.g. Fever for 2 days, sore throat, generalized fatigue"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full text-xs rounded-xl border border-gray-200 bg-white p-3 focus:border-indigo-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-800 mb-1">Initial Queue Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full text-xs rounded-xl border border-gray-200 bg-white p-3 font-semibold focus:border-indigo-600 focus:outline-none"
              >
                <option value="waiting">Waiting in OPD Queue</option>
                <option value="in-consultation">In-Consultation (Active Now)</option>
                <option value="confirmed">Confirmed</option>
              </select>
              <p className="text-[11px] text-gray-400 mt-1">
                Status automatically updates to 'completed' once consultation prescription is submitted.
              </p>
            </div>
          </div>

          {/* SUBMIT BUTTONS */}
          <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-4 border-t border-gray-100">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleRegister(false)}
              className="w-full sm:w-auto text-xs font-bold px-5 py-3 rounded-2xl border border-gray-300 text-gray-700 hover:bg-gray-50 transition cursor-pointer"
            >
              Register & Add to Waiting Queue
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() => handleRegister(true)}
              className="w-full sm:w-auto text-xs font-black uppercase tracking-wider px-6 py-3 rounded-2xl bg-indigo-600 text-white hover:bg-indigo-700 transition cursor-pointer shadow-md shadow-indigo-200 flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Registering...
                </>
              ) : (
                'Register & Start Consultation Now →'
              )}
            </button>
          </div>
        </div>
      </main>

      {/* Immediate Consultation Modal */}
      {isConsultModalOpen && activeVisit && (
        <PrescriptionModal
          isOpen={isConsultModalOpen}
          appointment={activeVisit}
          onClose={() => {
            setIsConsultModalOpen(false)
            navigate('/doctor/appointments')
          }}
          onSave={handleSaveConsultation}
        />
      )}
    </div>
  )
}

