import { useState, useEffect } from 'react'
import toast from 'react-hot-toast'
import DoctorNavbar from '../../components/doctor/DoctorNavbar'
import { doctorApi } from '../../api/doctorApi'

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export default function DoctorAvailability() {
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('schedule') // 'schedule' | 'delay' | 'emergency'

  // General Settings
  const [available, setAvailable] = useState(true)
  const [fee, setFee] = useState(500)
  const [selectedSlots, setSelectedSlots] = useState([])

  // OPD Schedule configuration
  const [startTime, setStartTime] = useState('09:00')
  const [endTime, setEndTime] = useState('14:00')
  const [slotDuration, setSlotDuration] = useState(15)
  const [breakStart, setBreakStart] = useState('11:30')
  const [breakEnd, setBreakEnd] = useState('12:00')
  const [maxPatients, setMaxPatients] = useState(25)
  const [availableDays, setAvailableDays] = useState(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'])
  const [savingSchedule, setSavingSchedule] = useState(false)

  // Delay Management
  const [delayMinutes, setDelayMinutes] = useState(15)
  const [delayReason, setDelayReason] = useState('')
  const [isDelayed, setIsDelayed] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [pauseReason, setPauseReason] = useState('')
  const [updatingDelay, setUpdatingDelay] = useState(false)

  // Emergency Leave Form
  const [leaveStart, setLeaveStart] = useState('')
  const [leaveEnd, setLeaveEnd] = useState('')
  const [leaveReason, setLeaveReason] = useState('')
  const [triggeringLeave, setTriggeringLeave] = useState(false)

  const fetchDoctorSettings = async () => {
    setLoading(true)
    try {
      const res = await doctorApi.getProfile()
      if (res.data.success && res.data.data) {
        const doc = res.data.data
        setAvailable(doc.available !== undefined ? doc.available : true)
        setFee(doc.fee !== undefined ? doc.fee : 500)
        if (Array.isArray(doc.slots)) {
          setSelectedSlots(doc.slots)
        }

        if (doc.opdSchedule) {
          const s = doc.opdSchedule
          if (s.startTime) setStartTime(s.startTime)
          if (s.endTime) setEndTime(s.endTime)
          if (s.slotDuration) setSlotDuration(s.slotDuration)
          if (s.breakStart) setBreakStart(s.breakStart)
          if (s.breakEnd) setBreakEnd(s.breakEnd)
          if (s.maxPatientsPerDay) setMaxPatients(s.maxPatientsPerDay)
          if (Array.isArray(s.availableDays)) setAvailableDays(s.availableDays)
        }

        if (doc.delayNotice) {
          setIsDelayed(Boolean(doc.delayNotice.isDelayed))
          setDelayMinutes(doc.delayNotice.delayMinutes || 15)
          setDelayReason(doc.delayNotice.reason || '')
        }

        setIsPaused(Boolean(doc.isPaused))
        setPauseReason(doc.pauseReason || '')
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load doctor settings')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDoctorSettings()
  }, [])

  // Toggle Day
  const handleToggleDay = (day) => {
    if (availableDays.includes(day)) {
      if (availableDays.length === 1) {
        return toast.error('You must keep at least one available day selected')
      }
      setAvailableDays(availableDays.filter((d) => d !== day))
    } else {
      setAvailableDays([...availableDays, day])
    }
  }

  // Save manual OPD timings & regenerate slots
  const handleSaveSchedule = async (e) => {
    e.preventDefault()
    setSavingSchedule(true)
    try {
      const res = await doctorApi.updateSchedule({
        startTime,
        endTime,
        slotDuration: Number(slotDuration),
        breakStart,
        breakEnd,
        maxPatientsPerDay: Number(maxPatients),
        availableDays,
      })

      if (res.data.success) {
        toast.success(res.data.message || 'OPD schedule updated and slots generated')
        if (Array.isArray(res.data.data?.slots)) {
          setSelectedSlots(res.data.data.slots)
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update schedule')
    } finally {
      setSavingSchedule(false)
    }
  }

  // Delay Management: Apply Delay
  const handleApplyDelay = async (mins, customReason) => {
    setUpdatingDelay(true)
    try {
      const targetMins = mins !== undefined ? mins : delayMinutes
      const reason = customReason !== undefined ? customReason : delayReason

      const res = await doctorApi.updateDelay({
        delayMinutes: Number(targetMins),
        reason: reason || 'Clinical procedure in progress',
        isDelayed: true,
      })

      if (res.data.success) {
        setIsDelayed(true)
        setDelayMinutes(Number(targetMins))
        setDelayReason(reason || 'Clinical procedure in progress')
        toast.success(res.data.message || 'Delay notice broadcasted to patient queue')
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update delay')
    } finally {
      setUpdatingDelay(false)
    }
  }

  // Clear Delay
  const handleClearDelay = async () => {
    setUpdatingDelay(true)
    try {
      const res = await doctorApi.updateDelay({
        isDelayed: false,
        delayMinutes: 0,
        reason: '',
      })
      if (res.data.success) {
        setIsDelayed(false)
        setDelayMinutes(0)
        setDelayReason('')
        toast.success('Delay cleared. OPD is running on normal schedule.')
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to clear delay')
    } finally {
      setUpdatingDelay(false)
    }
  }

  // Toggle Pause
  const handleTogglePause = async () => {
    try {
      const nextState = !isPaused
      const res = await doctorApi.togglePause({
        isPaused: nextState,
        pauseReason: nextState ? pauseReason || 'Doctor temporarily stepped out' : '',
      })
      if (res.data.success) {
        setIsPaused(nextState)
        toast.success(res.data.message)
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update pause state')
    }
  }

  // Emergency Leave
  const handleTriggerEmergencyLeave = async (e) => {
    e.preventDefault()
    if (!leaveStart) {
      return toast.error('Please select an emergency leave start date')
    }

    const confirmLeave = window.confirm(
      'Activating emergency leave will cancel affected upcoming patient appointments and mark them as doctor-unavailable. Proceed?'
    )
    if (!confirmLeave) return

    setTriggeringLeave(true)
    try {
      const res = await doctorApi.emergencyLeave({
        startDate: leaveStart,
        endDate: leaveEnd || leaveStart,
        reason: leaveReason || 'Doctor Emergency Leave',
      })
      if (res.data.success) {
        toast.success(res.data.message || 'Emergency leave triggered successfully')
        setAvailable(false)
        setLeaveStart('')
        setLeaveEnd('')
        setLeaveReason('')
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to activate emergency leave')
    } finally {
      setTriggeringLeave(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <DoctorNavbar />
        <div className="max-w-5xl mx-auto px-4 py-16 text-center text-slate-500">
          <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-sm font-medium">Loading OPD schedule & availability configuration...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-16 font-outfit">
      <DoctorNavbar />

      <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">OPD Timings & Queue Control</h1>
            <p className="text-xs text-slate-500 mt-1">
              Configure manual OPD timings, dynamic appointment slots, live delays, and emergency availability.
            </p>
          </div>

          {/* Real-time Status Badges */}
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`text-xs font-semibold px-3 py-1.5 rounded-full border flex items-center gap-1.5 ${
                available ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-red-50 text-red-700 border-red-200'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${available ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
              {available ? 'OPD Active' : 'Doctor Unavailable'}
            </span>

            {isDelayed && (
              <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-amber-50 text-amber-800 border border-amber-300 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
                Delay Active: +{delayMinutes}m
              </span>
            )}

            {isPaused && (
              <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-rose-50 text-rose-800 border border-rose-300 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                OPD Paused
              </span>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-2 border-b border-slate-200 pb-2">
          <button
            onClick={() => setActiveTab('schedule')}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer ${
              activeTab === 'schedule'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-white hover:text-slate-900'
            }`}
          >
            1. Manual OPD Timings & Slot Generator
          </button>
          <button
            onClick={() => setActiveTab('delay')}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'delay'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-white hover:text-slate-900'
            }`}
          >
            <span>2. Live Delay & Queue Pause</span>
            {isDelayed && <span className="w-2 h-2 rounded-full bg-amber-400"></span>}
          </button>
          <button
            onClick={() => setActiveTab('emergency')}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer ${
              activeTab === 'emergency'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-white hover:text-slate-900'
            }`}
          >
            3. Emergency Leave & Triage
          </button>
        </div>

        {/* TAB 1: MANUAL OPD TIMINGS & SLOT GENERATOR */}
        {activeTab === 'schedule' && (
          <div className="space-y-6">
            <form onSubmit={handleSaveSchedule} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6">
              <div>
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  Configurable OPD Working Hours
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Set your daily clinic shift. The system will automatically compute appointment slots while skipping your break interval.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                {/* Start Time */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    OPD Start Time *
                  </label>
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none focus:border-indigo-600 focus:bg-white"
                  />
                </div>

                {/* Closing Time */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    OPD Closing Time *
                  </label>
                  <input
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none focus:border-indigo-600 focus:bg-white"
                  />
                </div>

                {/* Slot Duration */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Appointment Duration
                  </label>
                  <select
                    value={slotDuration}
                    onChange={(e) => setSlotDuration(e.target.value)}
                    className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none focus:border-indigo-600 focus:bg-white cursor-pointer"
                  >
                    <option value="10">10 Minutes per patient</option>
                    <option value="15">15 Minutes per patient</option>
                    <option value="20">20 Minutes per patient</option>
                    <option value="30">30 Minutes per patient</option>
                    <option value="45">45 Minutes per patient</option>
                    <option value="60">60 Minutes per patient</option>
                  </select>
                </div>

                {/* Max Patients */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Max Patients / Day
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={maxPatients}
                    onChange={(e) => setMaxPatients(e.target.value)}
                    className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none focus:border-indigo-600 focus:bg-white"
                  />
                </div>
              </div>

              {/* Break Timings */}
              <div className="p-4 bg-amber-50/60 rounded-xl border border-amber-200 space-y-2">
                <h4 className="text-xs font-bold text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
                  <span>Recess / Break Timing (No Bookings Allowed)</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md">
                  <div>
                    <label className="block text-[11px] font-medium text-amber-800 mb-1">Break Starts</label>
                    <input
                      type="time"
                      value={breakStart}
                      onChange={(e) => setBreakStart(e.target.value)}
                      className="w-full text-xs bg-white border border-amber-300 rounded-lg px-3 py-2 outline-none focus:border-amber-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-amber-800 mb-1">Break Ends</label>
                    <input
                      type="time"
                      value={breakEnd}
                      onChange={(e) => setBreakEnd(e.target.value)}
                      className="w-full text-xs bg-white border border-amber-300 rounded-lg px-3 py-2 outline-none focus:border-amber-600"
                    />
                  </div>
                </div>
              </div>

              {/* Available Days */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Weekly OPD Days
                </label>
                <div className="flex flex-wrap gap-2">
                  {DAYS_OF_WEEK.map((day) => {
                    const isSelected = availableDays.includes(day)
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => handleToggleDay(day)}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-xl border transition cursor-pointer ${
                          isSelected
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {day}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Action */}
              <div className="flex justify-end pt-3 border-t border-slate-100">
                <button
                  type="submit"
                  disabled={savingSchedule}
                  className="px-6 py-2.5 text-xs bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition shadow-sm font-bold cursor-pointer disabled:opacity-50 flex items-center gap-2"
                >
                  {savingSchedule ? 'Generating Slots & Saving...' : 'Save Schedule & Compute Slots'}
                </button>
              </div>
            </form>

            {/* Generated Slots Preview Card */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                    Live Active OPD Slots ({selectedSlots.length} Slots Available)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    These slots are dynamically served to patients on the booking portal.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                {selectedSlots.map((s, idx) => (
                  <span
                    key={idx}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-100"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: APPOINTMENT DELAY & QUEUE PAUSE */}
        {activeTab === 'delay' && (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6">
              <div>
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  Appointment Delay & Queue Adjustment
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  When emergency cases or complex consultations arise, notify waiting patients and automatically shift estimated consultation times.
                </p>
              </div>

              {/* Active Delay Warning Banner */}
              {isDelayed ? (
                <div className="p-4 bg-amber-50 rounded-xl border border-amber-300 flex items-start justify-between gap-4">
                  <div>
                    <h4 className="text-xs font-bold text-amber-900 uppercase tracking-wider flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse"></span>
                      Delay Active: +{delayMinutes} Minutes
                    </h4>
                    <p className="text-xs text-amber-800 mt-1">
                      Reason: <span className="font-semibold">{delayReason || 'Clinical delay in progress'}</span>
                    </p>
                    <p className="text-[11px] text-amber-700 mt-0.5">
                      Patient portals display this estimated delay on their appointment dashboards.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearDelay}
                    disabled={updatingDelay}
                    className="px-4 py-2 text-xs bg-white text-amber-900 border border-amber-300 rounded-lg hover:bg-amber-100 font-bold transition cursor-pointer shadow-xs"
                  >
                    Clear Delay / Back on Schedule
                  </button>
                </div>
              ) : (
                <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 font-medium">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                  OPD is currently running on time without any delay notices.
                </div>
              )}

              {/* Quick Delay Presets */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Quick Add Extra Consultation Time
                </label>
                <div className="flex flex-wrap gap-2.5">
                  {[10, 15, 20, 30, 45].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => handleApplyDelay(mins, `Consultations delayed by ~${mins} minutes`)}
                      disabled={updatingDelay}
                      className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-200 transition cursor-pointer"
                    >
                      +{mins} Minutes
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Delay Form */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Custom Delay Broadcast
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Delay Duration (Minutes)
                    </label>
                    <input
                      type="number"
                      min="5"
                      max="180"
                      value={delayMinutes}
                      onChange={(e) => setDelayMinutes(e.target.value)}
                      className="w-full text-xs bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-indigo-600"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Reason / Message for Patients
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Critical trauma patient under evaluation in OPD room"
                      value={delayReason}
                      onChange={(e) => setDelayReason(e.target.value)}
                      className="w-full text-xs bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-indigo-600"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => handleApplyDelay(delayMinutes, delayReason)}
                    disabled={updatingDelay}
                    className="px-5 py-2 text-xs bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition font-bold shadow-xs cursor-pointer"
                  >
                    Broadcast Delay to Patient Queue
                  </button>
                </div>
              </div>

              {/* Temporary OPD Pause Card */}
              <div className="p-4 bg-rose-50/50 rounded-xl border border-rose-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-rose-950 uppercase tracking-wider">
                      Temporarily Pause OPD Intake
                    </h4>
                    <p className="text-[11px] text-rose-800">
                      Temporarily halts new patient admissions while you handle existing consultations.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleTogglePause}
                    className={`px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
                      isPaused
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-rose-600 text-white hover:bg-rose-700'
                    }`}
                  >
                    {isPaused ? 'Resume OPD Intake' : 'Pause OPD Appointments'}
                  </button>
                </div>

                {isPaused && (
                  <div>
                    <label className="block text-[11px] font-medium text-rose-900 mb-1">
                      Reason for Temporary Pause
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Attending urgent ward rounds, back in 20 minutes"
                      value={pauseReason}
                      onChange={(e) => setPauseReason(e.target.value)}
                      className="w-full text-xs bg-white border border-rose-300 rounded-lg px-3 py-2 outline-none focus:border-rose-600"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: EMERGENCY LEAVE & TRIAGE */}
        {activeTab === 'emergency' && (
          <form onSubmit={handleTriggerEmergencyLeave} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
            <div>
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                Emergency Unavailability & Medical Leave
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Marking emergency leave will notify scheduled patients and cancel upcoming appointments for the duration.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Start Date *
                </label>
                <input
                  type="date"
                  required
                  min={new Date().toISOString().split('T')[0]}
                  value={leaveStart}
                  onChange={(e) => setLeaveStart(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none focus:border-indigo-600 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  End Date (Optional)
                </label>
                <input
                  type="date"
                  min={leaveStart || new Date().toISOString().split('T')[0]}
                  value={leaveEnd}
                  onChange={(e) => setLeaveEnd(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none focus:border-indigo-600 focus:bg-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Leave Reason & Patient Notice
                </label>
                <input
                  type="text"
                  placeholder="e.g. Unforeseen medical emergency / Urgent hospital conference"
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none focus:border-indigo-600 focus:bg-white"
                />
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100">
              <button
                type="submit"
                disabled={triggeringLeave}
                className="px-6 py-2.5 text-xs bg-red-600 text-white rounded-xl hover:bg-red-700 transition shadow-sm font-bold cursor-pointer disabled:opacity-50"
              >
                {triggeringLeave ? 'Activating Emergency Leave...' : 'Activate Emergency Leave'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
