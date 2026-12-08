import { useState, useEffect } from 'react'

const COMMON_UNITS = [
  'Tablet',
  'Capsule',
  'Syrup',
  'ml',
  'mg',
  'g',
  'Drops',
  'Injection',
  'Cream',
  'Ointment',
  'Inhaler',
  'Other',
]

const INVESTIGATION_CATEGORIES = ['Radiology', 'Pathology', 'Cardiology', 'Other']

const COMMON_RADIOLOGY_TESTS = ['X-Ray', 'CT Scan', 'MRI', 'Ultrasound (USG)', 'Mammography']
const COMMON_PATHOLOGY_TESTS = [
  'CBC (Complete Blood Count)',
  'Blood Sugar (Fasting / PP)',
  'Lipid Profile',
  'Liver Function Test (LFT)',
  'Kidney Function Test (KFT)',
  'Thyroid Profile (T3, T4, TSH)',
  'Urine Routine & Microscopic',
  'HbA1c',
]
const COMMON_CARDIOLOGY_TESTS = ['ECG (12 Lead)', 'Echocardiogram (2D Echo)', 'TMT (Stress Test)']

const XRAY_VIEWS = ['PA View', 'AP View', 'Lateral View', 'AP & Lateral', 'Oblique', 'Standard']

export default function PrescriptionModal({ isOpen, onClose, onSave, appointment }) {
  // Clinical Consultation State
  const [symptoms, setSymptoms] = useState('')
  const [diagnosis, setDiagnosis] = useState('')
  const [clinicalNotes, setClinicalNotes] = useState('')
  const [treatment, setTreatment] = useState('')
  const [advice, setAdvice] = useState('')
  const [followUpDate, setFollowUpDate] = useState('')
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(false)

  // Section A: Vitals
  const [vitals, setVitals] = useState({
    bloodPressure: '',
    pulseRate: '',
    temperature: '',
    spO2: '',
    weight: '',
    height: '',
    respiratoryRate: '',
    bmi: '',
  })

  // Section B: Clinical Information
  const [clinicalInfo, setClinicalInfo] = useState({
    chiefComplaints: '',
    symptomsDuration: '',
    medicalHistory: '',
    allergies: '',
    currentMedications: '',
    clinicalExamination: '',
  })

  // Dynamic Medicines list
  const [medicines, setMedicines] = useState([
    {
      name: '',
      strength: '500 mg',
      dosage: '1',
      unit: 'Tablet',
      customUnit: '',
      frequency: '1-0-1',
      duration: '5 Days',
      quantity: '10',
      foodTiming: 'After food',
      instructions: 'Take with warm water',
    },
  ])

  // Dynamic Categorized Investigations list
  const [investigations, setInvestigations] = useState([
    {
      category: 'Pathology',
      testName: 'CBC (Complete Blood Count)',
      customTest: '',
      bodyPartOrDetails: 'Routine blood panel',
      viewSpecification: '',
      instructions: '12 hours overnight fasting',
    },
  ])

  // Prepopulate if appointment has existing prescription / vitals
  useEffect(() => {
    if (appointment) {
      if (appointment.prescription) {
        const p = appointment.prescription
        setSymptoms(p.symptoms || appointment.reason || '')
        setDiagnosis(p.diagnosis || '')
        setClinicalNotes(p.clinicalNotes || '')
        setTreatment(p.treatment || '')
        setAdvice(p.advice || '')
        setFollowUpDate(p.followUpDate || '')
        setNotes(p.notes || '')

        if (Array.isArray(p.medicines) && p.medicines.length > 0) {
          setMedicines(
            p.medicines.map((m) => ({
              ...m,
              customUnit: !COMMON_UNITS.includes(m.unit) ? m.unit : '',
            }))
          )
        }

        if (Array.isArray(p.investigations) && p.investigations.length > 0) {
          setInvestigations(
            p.investigations.map((inv) => ({
              category: inv.category || 'Other',
              testName: inv.testName || '',
              customTest: '',
              bodyPartOrDetails: inv.bodyPartOrDetails || '',
              viewSpecification: inv.viewSpecification || '',
              instructions: inv.instructions || '',
            }))
          )
        }
      } else {
        setSymptoms(appointment.reason || '')
      }

      if (appointment.vitals) {
        setVitals({
          bloodPressure: appointment.vitals.bloodPressure || '',
          pulseRate: appointment.vitals.pulseRate || '',
          temperature: appointment.vitals.temperature || '',
          spO2: appointment.vitals.spO2 || '',
          weight: appointment.vitals.weight || '',
          height: appointment.vitals.height || '',
          respiratoryRate: appointment.vitals.respiratoryRate || '',
          bmi: appointment.vitals.bmi || '',
        })
      }

      if (appointment.clinicalInfo) {
        setClinicalInfo({
          chiefComplaints: appointment.clinicalInfo.chiefComplaints || appointment.reason || '',
          symptomsDuration: appointment.clinicalInfo.symptomsDuration || '',
          medicalHistory: appointment.clinicalInfo.medicalHistory || '',
          allergies: appointment.clinicalInfo.allergies || '',
          currentMedications: appointment.clinicalInfo.currentMedications || '',
          clinicalExamination: appointment.clinicalInfo.clinicalExamination || '',
        })
      }
    }
  }, [appointment])

  // Live Auto-Calculate BMI when weight (kg) and height (cm) change
  const handleVitalChange = (field, value) => {
    const updated = { ...vitals, [field]: value }
    const wt = Number(field === 'weight' ? value : vitals.weight)
    const ht = Number(field === 'height' ? value : vitals.height)

    if (wt > 0 && ht > 0) {
      const htInM = ht / 100
      updated.bmi = String(Math.round((wt / (htInM * htInM)) * 10) / 10)
    }
    setVitals(updated)
  }

  if (!isOpen || !appointment) return null

  // Medicines handlers
  const handleAddMedicine = () => {
    setMedicines([
      ...medicines,
      {
        name: '',
        strength: '',
        dosage: '1',
        unit: 'Tablet',
        customUnit: '',
        frequency: '1-0-1',
        duration: '5 Days',
        quantity: '',
        foodTiming: 'After food',
        instructions: '',
      },
    ])
  }

  const handleRemoveMedicine = (index) => {
    setMedicines(medicines.filter((_, i) => i !== index))
  }

  const handleChangeMedicine = (index, field, value) => {
    const updated = [...medicines]
    updated[index][field] = value
    setMedicines(updated)
  }

  // Investigations handlers
  const handleAddInvestigation = () => {
    setInvestigations([
      ...investigations,
      {
        category: 'Radiology',
        testName: 'X-Ray',
        customTest: '',
        bodyPartOrDetails: 'Chest',
        viewSpecification: 'PA View',
        instructions: 'Report with digital films',
      },
    ])
  }

  const handleRemoveInvestigation = (index) => {
    setInvestigations(investigations.filter((_, i) => i !== index))
  }

  const handleChangeInvestigation = (index, field, value) => {
    const updated = [...investigations]
    updated[index][field] = value
    setInvestigations(updated)
  }

  // Form submit handler
  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      const formattedMeds = medicines
        .filter((m) => m.name && m.name.trim())
        .map((m) => ({
          name: m.name.trim(),
          strength: m.strength ? m.strength.trim() : '',
          dosage: m.dosage ? m.dosage.trim() : '1',
          unit: m.unit === 'Other' && m.customUnit ? m.customUnit.trim() : m.unit,
          frequency: m.frequency,
          duration: m.duration,
          quantity: m.quantity ? m.quantity.trim() : '',
          foodTiming: m.foodTiming,
          instructions: m.instructions ? m.instructions.trim() : '',
        }))

      const formattedInvs = investigations
        .filter((inv) => (inv.testName && inv.testName.trim()) || (inv.customTest && inv.customTest.trim()))
        .map((inv) => {
          const actualTestName = inv.testName === 'Other' && inv.customTest ? inv.customTest.trim() : inv.testName
          return {
            category: inv.category || 'Other',
            testName: actualTestName,
            bodyPartOrDetails: inv.bodyPartOrDetails ? inv.bodyPartOrDetails.trim() : '',
            viewSpecification: inv.viewSpecification ? inv.viewSpecification.trim() : '',
            instructions: inv.instructions ? inv.instructions.trim() : '',
          }
        })

      await onSave({
        symptoms: symptoms || clinicalInfo.chiefComplaints,
        diagnosis,
        clinicalNotes,
        treatment,
        advice,
        followUpDate,
        notes,
        medicines: formattedMeds,
        investigations: formattedInvs,
        vitals,
        clinicalInfo,
      })

      onClose()
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const patName = appointment.patient?.name || 'Walk-in Patient'
  const patId = appointment.patient?.patientId || `PAT-${String(appointment.patient?._id || '').slice(-6).toUpperCase()}`
  const visitType = appointment.source === 'walk-in' ? 'Offline Walk-in OPD' : 'Online Appointment'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 overflow-y-auto">
      <div className="relative w-full max-w-5xl rounded-3xl bg-white shadow-2xl border border-gray-100 my-6 max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4 bg-linear-to-r from-indigo-50/70 via-white to-indigo-50/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center text-lg font-bold shadow-xs">
              🩺
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-gray-900 tracking-tight">Clinical Consultation & Rx</h2>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                  {visitType}
                </span>
              </div>
              <p className="text-xs text-gray-500">
                Patient: <span className="font-bold text-gray-900">{patName}</span> ({patId}) • {appointment.date} ({appointment.slot})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="text-gray-400 hover:text-gray-700 p-2 rounded-xl hover:bg-gray-100 transition cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* SECTION A: PATIENT VITALS */}
          <div className="rounded-2xl border border-blue-100 bg-blue-50/40 p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-blue-900 flex items-center gap-2">
                <span>❤️</span> Section A: Recorded Clinical Vitals
              </h3>
              {vitals.bmi && (
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                  BMI: {vitals.bmi} kg/m²
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-gray-600 mb-1">Blood Pressure</label>
                <input
                  type="text"
                  placeholder="120/80"
                  value={vitals.bloodPressure}
                  onChange={(e) => handleVitalChange('bloodPressure', e.target.value)}
                  className="w-full text-xs rounded-xl border border-gray-200 bg-white px-2.5 py-2 focus:border-indigo-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-600 mb-1">Pulse (bpm)</label>
                <input
                  type="number"
                  placeholder="72"
                  value={vitals.pulseRate}
                  onChange={(e) => handleVitalChange('pulseRate', e.target.value)}
                  className="w-full text-xs rounded-xl border border-gray-200 bg-white px-2.5 py-2 focus:border-indigo-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-600 mb-1">Temp (°F)</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="98.6"
                  value={vitals.temperature}
                  onChange={(e) => handleVitalChange('temperature', e.target.value)}
                  className="w-full text-xs rounded-xl border border-gray-200 bg-white px-2.5 py-2 focus:border-indigo-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-600 mb-1">SpO2 (%)</label>
                <input
                  type="number"
                  placeholder="98"
                  value={vitals.spO2}
                  onChange={(e) => handleVitalChange('spO2', e.target.value)}
                  className="w-full text-xs rounded-xl border border-gray-200 bg-white px-2.5 py-2 focus:border-indigo-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-600 mb-1">Weight (kg)</label>
                <input
                  type="number"
                  step="0.5"
                  placeholder="70"
                  value={vitals.weight}
                  onChange={(e) => handleVitalChange('weight', e.target.value)}
                  className="w-full text-xs rounded-xl border border-gray-200 bg-white px-2.5 py-2 focus:border-indigo-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-600 mb-1">Height (cm)</label>
                <input
                  type="number"
                  placeholder="170"
                  value={vitals.height}
                  onChange={(e) => handleVitalChange('height', e.target.value)}
                  className="w-full text-xs rounded-xl border border-gray-200 bg-white px-2.5 py-2 focus:border-indigo-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-600 mb-1">Resp. Rate (/min)</label>
                <input
                  type="number"
                  placeholder="16"
                  value={vitals.respiratoryRate}
                  onChange={(e) => handleVitalChange('respiratoryRate', e.target.value)}
                  className="w-full text-xs rounded-xl border border-gray-200 bg-white px-2.5 py-2 focus:border-indigo-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* SECTION B: CLINICAL INFORMATION & HISTORY */}
          <div className="rounded-2xl border border-gray-200 p-4 bg-gray-50/50">
            <h3 className="text-xs font-black uppercase tracking-wider text-gray-900 mb-3 flex items-center gap-2">
              <span>📋</span> Section B: Clinical Assessment & Patient History
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Chief Complaints</label>
                <textarea
                  rows="2"
                  placeholder="e.g. Fever, persistent cough with throat pain"
                  value={clinicalInfo.chiefComplaints || symptoms}
                  onChange={(e) => {
                    setClinicalInfo({ ...clinicalInfo, chiefComplaints: e.target.value })
                    setSymptoms(e.target.value)
                  }}
                  className="w-full text-xs rounded-xl border border-gray-200 bg-white p-2.5 focus:border-indigo-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Symptoms Duration & Progress</label>
                <input
                  type="text"
                  placeholder="e.g. 3 days, acute onset with worsening at night"
                  value={clinicalInfo.symptomsDuration}
                  onChange={(e) => setClinicalInfo({ ...clinicalInfo, symptomsDuration: e.target.value })}
                  className="w-full text-xs rounded-xl border border-gray-200 bg-white p-2.5 focus:border-indigo-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Past Medical & Surgical History</label>
                <input
                  type="text"
                  placeholder="e.g. Type 2 Diabetes (5 yrs), Hypertension"
                  value={clinicalInfo.medicalHistory}
                  onChange={(e) => setClinicalInfo({ ...clinicalInfo, medicalHistory: e.target.value })}
                  className="w-full text-xs rounded-xl border border-gray-200 bg-white p-2.5 focus:border-indigo-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-rose-700 mb-1">Known Drug Allergies</label>
                <input
                  type="text"
                  placeholder="e.g. Penicillin, Sulfa drugs, None reported"
                  value={clinicalInfo.allergies}
                  onChange={(e) => setClinicalInfo({ ...clinicalInfo, allergies: e.target.value })}
                  className="w-full text-xs rounded-xl border border-rose-200 bg-rose-50/30 p-2.5 focus:border-rose-500 focus:outline-none text-rose-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Current Ongoing Medications</label>
                <input
                  type="text"
                  placeholder="e.g. Metformin 500mg OD, Telmisartan 40mg"
                  value={clinicalInfo.currentMedications}
                  onChange={(e) => setClinicalInfo({ ...clinicalInfo, currentMedications: e.target.value })}
                  className="w-full text-xs rounded-xl border border-gray-200 bg-white p-2.5 focus:border-indigo-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Clinical Physical Examination</label>
                <input
                  type="text"
                  placeholder="e.g. Chest: bilateral clear, Throat: congested, Abdomen: soft"
                  value={clinicalInfo.clinicalExamination}
                  onChange={(e) => setClinicalInfo({ ...clinicalInfo, clinicalExamination: e.target.value })}
                  className="w-full text-xs rounded-xl border border-gray-200 bg-white p-2.5 focus:border-indigo-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* SECTION C: DIAGNOSIS & CLINICAL NOTES */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-800 mb-1">
                Clinical Diagnosis <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Acute Upper Respiratory Tract Infection (URTI)"
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                className="w-full text-xs rounded-xl border border-gray-200 bg-white p-2.5 font-bold text-gray-900 focus:border-indigo-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-800 mb-1">Clinical Notes & Treatment Plan</label>
              <input
                type="text"
                placeholder="e.g. Symptomatic management, repeat evaluation if fever persists"
                value={clinicalNotes}
                onChange={(e) => setClinicalNotes(e.target.value)}
                className="w-full text-xs rounded-xl border border-gray-200 bg-white p-2.5 focus:border-indigo-600 focus:outline-none"
              />
            </div>
          </div>

          {/* SECTION D: Rx MEDICINES */}
          <div className="rounded-2xl border border-gray-200 p-4 bg-white shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-indigo-700 flex items-center gap-1.5">
                <span>💊</span> Rx - Prescribed Medicines ({medicines.length})
              </h3>
              <button
                type="button"
                onClick={handleAddMedicine}
                className="text-xs font-bold px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition cursor-pointer flex items-center gap-1"
              >
                + Add Medicine
              </button>
            </div>

            <div className="space-y-3">
              {medicines.map((med, idx) => (
                <div key={idx} className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/70 relative">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-black text-indigo-700 uppercase tracking-wider">
                      Medicine #{idx + 1}
                    </span>
                    {medicines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveMedicine(idx)}
                        className="text-xs text-rose-500 hover:text-rose-700 font-bold cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-2.5">
                    {/* Medicine Name */}
                    <div className="md:col-span-2">
                      <label className="block text-[10px] font-bold text-gray-600 mb-0.5">Medicine Name *</label>
                      <input
                        type="text"
                        placeholder="e.g. Paracetamol"
                        value={med.name}
                        onChange={(e) => handleChangeMedicine(idx, 'name', e.target.value)}
                        className="w-full text-xs rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 font-bold focus:border-indigo-600 focus:outline-none"
                      />
                    </div>

                    {/* Strength */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 mb-0.5">Strength</label>
                      <input
                        type="text"
                        placeholder="e.g. 500 mg"
                        value={med.strength}
                        onChange={(e) => handleChangeMedicine(idx, 'strength', e.target.value)}
                        className="w-full text-xs rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 focus:border-indigo-600 focus:outline-none"
                      />
                    </div>

                    {/* Unit Dropdown */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 mb-0.5">Unit</label>
                      <select
                        value={med.unit}
                        onChange={(e) => handleChangeMedicine(idx, 'unit', e.target.value)}
                        className="w-full text-xs rounded-lg border border-gray-200 bg-white px-2 py-1.5 focus:border-indigo-600 focus:outline-none font-semibold"
                      >
                        {COMMON_UNITS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                      {med.unit === 'Other' && (
                        <input
                          type="text"
                          placeholder="Custom Unit"
                          value={med.customUnit || ''}
                          onChange={(e) => handleChangeMedicine(idx, 'customUnit', e.target.value)}
                          className="w-full text-[11px] rounded-lg border border-indigo-200 bg-indigo-50/50 px-2 py-1 mt-1 focus:outline-none"
                        />
                      )}
                    </div>

                    {/* Frequency */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 mb-0.5">Frequency</label>
                      <select
                        value={med.frequency}
                        onChange={(e) => handleChangeMedicine(idx, 'frequency', e.target.value)}
                        className="w-full text-xs rounded-lg border border-gray-200 bg-white px-2 py-1.5 focus:border-indigo-600 focus:outline-none"
                      >
                        <option value="1-0-1">1-0-1 (Twice daily)</option>
                        <option value="1-1-1">1-1-1 (Thrice daily)</option>
                        <option value="1-0-0">1-0-0 (Morning)</option>
                        <option value="0-0-1">0-0-1 (Night)</option>
                        <option value="Once daily">Once daily (OD)</option>
                        <option value="SOS">SOS (As needed)</option>
                        <option value="Stat">Stat (Immediately)</option>
                      </select>
                    </div>

                    {/* Duration */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 mb-0.5">Duration</label>
                      <input
                        type="text"
                        placeholder="e.g. 5 Days"
                        value={med.duration}
                        onChange={(e) => handleChangeMedicine(idx, 'duration', e.target.value)}
                        className="w-full text-xs rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 focus:border-indigo-600 focus:outline-none"
                      />
                    </div>

                    {/* Food Timing */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 mb-0.5">Food Timing</label>
                      <select
                        value={med.foodTiming}
                        onChange={(e) => handleChangeMedicine(idx, 'foodTiming', e.target.value)}
                        className="w-full text-xs rounded-lg border border-gray-200 bg-white px-2 py-1.5 focus:border-indigo-600 focus:outline-none"
                      >
                        <option value="After food">After food</option>
                        <option value="Before food">Before food</option>
                        <option value="With food">With food</option>
                        <option value="Empty stomach">Empty stomach</option>
                      </select>
                    </div>

                    {/* Quantity */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 mb-0.5">Quantity</label>
                      <input
                        type="text"
                        placeholder="e.g. 10 Tablets"
                        value={med.quantity}
                        onChange={(e) => handleChangeMedicine(idx, 'quantity', e.target.value)}
                        className="w-full text-xs rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 focus:border-indigo-600 focus:outline-none"
                      />
                    </div>

                    {/* Special Instructions */}
                    <div className="md:col-span-4">
                      <label className="block text-[10px] font-bold text-gray-600 mb-0.5">Instructions</label>
                      <input
                        type="text"
                        placeholder="e.g. Take with warm water, avoid dairy"
                        value={med.instructions}
                        onChange={(e) => handleChangeMedicine(idx, 'instructions', e.target.value)}
                        className="w-full text-xs rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 focus:border-indigo-600 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* SECTION E: CATEGORIZED INVESTIGATIONS & DIAGNOSTIC TESTS */}
          <div className="rounded-2xl border border-sky-200 p-4 bg-sky-50/30">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-sky-900 flex items-center gap-1.5">
                  <span>🔬</span> Investigations & Diagnostic Tests ({investigations.length})
                </h3>
                <p className="text-[11px] text-sky-700">Recommend Radiology (X-Ray views), Pathology, Cardiology, or Custom tests</p>
              </div>
              <button
                type="button"
                onClick={handleAddInvestigation}
                className="text-xs font-bold px-3 py-1.5 rounded-xl bg-sky-600 text-white hover:bg-sky-700 transition cursor-pointer flex items-center gap-1 shadow-xs"
              >
                + Add Test
              </button>
            </div>

            <div className="space-y-3">
              {investigations.map((inv, idx) => (
                <div key={idx} className="p-3.5 rounded-xl border border-sky-100 bg-white shadow-xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-black text-sky-800 uppercase tracking-wider">
                      Investigation #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveInvestigation(idx)}
                      className="text-xs text-rose-500 hover:text-rose-700 font-bold cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2.5">
                    {/* Category */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 mb-0.5">Category</label>
                      <select
                        value={inv.category}
                        onChange={(e) => {
                          const cat = e.target.value
                          const defaultTest =
                            cat === 'Radiology'
                              ? 'X-Ray'
                              : cat === 'Pathology'
                              ? 'CBC (Complete Blood Count)'
                              : cat === 'Cardiology'
                              ? 'ECG (12 Lead)'
                              : 'Other'
                          const updated = [...investigations]
                          updated[idx].category = cat
                          updated[idx].testName = defaultTest
                          setInvestigations(updated)
                        }}
                        className="w-full text-xs rounded-lg border border-gray-200 bg-white px-2 py-1.5 font-bold focus:border-sky-600 focus:outline-none"
                      >
                        {INVESTIGATION_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Test Selection */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 mb-0.5">Test Name</label>
                      {inv.category === 'Radiology' ? (
                        <select
                          value={inv.testName}
                          onChange={(e) => handleChangeInvestigation(idx, 'testName', e.target.value)}
                          className="w-full text-xs rounded-lg border border-gray-200 bg-white px-2 py-1.5 font-bold focus:border-sky-600 focus:outline-none"
                        >
                          {COMMON_RADIOLOGY_TESTS.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                          <option value="Other">Other / Custom</option>
                        </select>
                      ) : inv.category === 'Pathology' ? (
                        <select
                          value={inv.testName}
                          onChange={(e) => handleChangeInvestigation(idx, 'testName', e.target.value)}
                          className="w-full text-xs rounded-lg border border-gray-200 bg-white px-2 py-1.5 font-bold focus:border-sky-600 focus:outline-none"
                        >
                          {COMMON_PATHOLOGY_TESTS.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                          <option value="Other">Other / Custom</option>
                        </select>
                      ) : inv.category === 'Cardiology' ? (
                        <select
                          value={inv.testName}
                          onChange={(e) => handleChangeInvestigation(idx, 'testName', e.target.value)}
                          className="w-full text-xs rounded-lg border border-gray-200 bg-white px-2 py-1.5 font-bold focus:border-sky-600 focus:outline-none"
                        >
                          {COMMON_CARDIOLOGY_TESTS.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                          <option value="Other">Other / Custom</option>
                        </select>
                      ) : (
                        <input
                          type="text"
                          placeholder="Test Name"
                          value={inv.testName}
                          onChange={(e) => handleChangeInvestigation(idx, 'testName', e.target.value)}
                          className="w-full text-xs rounded-lg border border-gray-200 bg-white px-2 py-1.5 font-bold focus:border-sky-600 focus:outline-none"
                        />
                      )}

                      {inv.testName === 'Other' && (
                        <input
                          type="text"
                          placeholder="Specify Test Name"
                          value={inv.customTest || ''}
                          onChange={(e) => handleChangeInvestigation(idx, 'customTest', e.target.value)}
                          className="w-full text-[11px] rounded-lg border border-sky-300 bg-sky-50 px-2 py-1 mt-1 focus:outline-none"
                        />
                      )}
                    </div>

                    {/* Body Part / Target Area */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 mb-0.5">Body Part / Details</label>
                      <input
                        type="text"
                        placeholder="e.g. Chest, Lumbar Spine, Right Knee"
                        value={inv.bodyPartOrDetails}
                        onChange={(e) => handleChangeInvestigation(idx, 'bodyPartOrDetails', e.target.value)}
                        className="w-full text-xs rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 focus:border-sky-600 focus:outline-none"
                      />
                    </div>

                    {/* View Specification (for X-Ray / Radiology) */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 mb-0.5">View Spec (if X-Ray)</label>
                      {inv.testName === 'X-Ray' ? (
                        <select
                          value={inv.viewSpecification}
                          onChange={(e) => handleChangeInvestigation(idx, 'viewSpecification', e.target.value)}
                          className="w-full text-xs rounded-lg border border-gray-200 bg-white px-2 py-1.5 focus:border-sky-600 focus:outline-none"
                        >
                          <option value="">Select View</option>
                          {XRAY_VIEWS.map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          placeholder="e.g. Fasting sample"
                          value={inv.viewSpecification}
                          onChange={(e) => handleChangeInvestigation(idx, 'viewSpecification', e.target.value)}
                          className="w-full text-xs rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 focus:border-sky-600 focus:outline-none"
                        />
                      )}
                    </div>

                    {/* Special Instructions */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 mb-0.5">Instructions</label>
                      <input
                        type="text"
                        placeholder="e.g. Overnight fasting, bring old films"
                        value={inv.instructions}
                        onChange={(e) => handleChangeInvestigation(idx, 'instructions', e.target.value)}
                        className="w-full text-xs rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 focus:border-sky-600 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* SECTION F: PHYSICIAN ADVICE & FOLLOW-UP */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-gray-800 mb-1">Physician's Advice & Lifestyle Guidance</label>
              <textarea
                rows="2"
                placeholder="e.g. Maintain good hydration (2.5L daily), warm saline gargles, adequate rest, avoid cold fluids."
                value={advice}
                onChange={(e) => setAdvice(e.target.value)}
                className="w-full text-xs rounded-xl border border-gray-200 bg-white p-2.5 focus:border-indigo-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-800 mb-1">Recommended Follow-up Schedule</label>
              <input
                type="text"
                placeholder="e.g. After 5 days / SOS"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="w-full text-xs rounded-xl border border-gray-200 bg-white p-2.5 focus:border-indigo-600 focus:outline-none font-bold"
              />
              <p className="text-[10px] text-gray-400 mt-1">Specify date or time period for follow-up.</p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="text-xs font-bold px-4 py-2.5 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="text-xs font-black uppercase tracking-wider px-6 py-2.5 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 transition cursor-pointer shadow-md shadow-indigo-200 flex items-center gap-2"
            >
              {loading ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Saving Consultation...
                </>
              ) : (
                'Save & Complete Consultation'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
