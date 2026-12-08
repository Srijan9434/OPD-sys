import React, { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import DoctorNavbar from '../../components/doctor/DoctorNavbar'
import { doctorApi } from '../../api/doctorApi'

export default function DoctorBilling() {
  const [searchParams] = useSearchParams()
  const initialAptId = searchParams.get('appointmentId') || ''
  const initialPatientId = searchParams.get('patientId') || ''

  const [activeTab, setActiveTab] = useState('generate') // 'generate' | 'records'

  // Patient selection state
  const [patientSearch, setPatientSearch] = useState('')
  const [patientResults, setPatientResults] = useState([])
  const [searchingPatient, setSearchingPatient] = useState(false)
  const [selectedPatient, setSelectedPatient] = useState(null)
  const [selectedAppointment, setSelectedAppointment] = useState(null)

  // Bill items state
  const [items, setItems] = useState([
    {
      itemType: 'consultation',
      name: 'Outpatient Specialist Consultation',
      category: 'Consultation',
      quantity: 1,
      unitPrice: 500,
      totalPrice: 500,
      notes: '',
    },
  ])

  // Discount & Tax calculations
  const [discountType, setDiscountType] = useState('flat') // 'flat' | 'percentage'
  const [discountValue, setDiscountValue] = useState(0)
  const [gstRate, setGstRate] = useState(0) // 0% standard healthcare exempt

  // Payment Recording
  const [amountPaid, setAmountPaid] = useState(500)
  const [paymentMethod, setPaymentMethod] = useState('cash')
  const [transactionReference, setTransactionReference] = useState('')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Records / Bill list state
  const [bills, setBills] = useState([])
  const [loadingBills, setLoadingBills] = useState(false)
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')

  // Partial Payment Modal state
  const [selectedBillForPay, setSelectedBillForPay] = useState(null)
  const [payAmount, setPayAmount] = useState('')
  const [payMethod, setPayMethod] = useState('cash')
  const [payRef, setPayRef] = useState('')
  const [recordingPay, setRecordingPay] = useState(false)

  // Load bills on tab change
  useEffect(() => {
    if (activeTab === 'records') {
      fetchBills()
    }
  }, [activeTab, statusFilter])

  // Fetch initial appointment / patient details if passed via query params
  useEffect(() => {
    if (initialPatientId) {
      doctorApi
        .searchPatients(initialPatientId)
        .then((res) => {
          if (res.data?.success && res.data.data?.length > 0) {
            setSelectedPatient(res.data.data[0])
          }
        })
        .catch(() => {})
    }
  }, [initialPatientId])

  const fetchBills = async () => {
    setLoadingBills(true)
    try {
      const res = await doctorApi.getBills({
        status: statusFilter,
        search: searchQuery,
      })
      if (res.data?.success) {
        setBills(res.data.data || [])
      }
    } catch (err) {
      toast.error('Failed to load bill records')
    } finally {
      setLoadingBills(false)
    }
  }

  // Live item recalculation
  const handleItemChange = (index, field, value) => {
    const updated = [...items]
    updated[index][field] = value

    const qty = Math.max(Number(field === 'quantity' ? value : updated[index].quantity) || 1, 1)
    const price = Math.max(Number(field === 'unitPrice' ? value : updated[index].unitPrice) || 0, 0)
    updated[index].totalPrice = Math.round(qty * price * 100) / 100

    setItems(updated)
  }

  const handleAddItem = (preset) => {
    if (preset) {
      setItems([...items, preset])
    } else {
      setItems([
        ...items,
        {
          itemType: 'other',
          name: '',
          category: 'General',
          quantity: 1,
          unitPrice: 0,
          totalPrice: 0,
          notes: '',
        },
      ])
    }
  }

  const handleRemoveItem = (index) => {
    if (items.length === 1) {
      toast.error('Bill must contain at least one item')
      return
    }
    setItems(items.filter((_, i) => i !== index))
  }

  // Compute live subtotal, discount, GST and final amount
  const subtotal = Math.round(items.reduce((acc, curr) => acc + (Number(curr.totalPrice) || 0), 0) * 100) / 100
  const discVal = Math.max(Number(discountValue) || 0, 0)
  const discountAmount =
    discountType === 'percentage' ? Math.round(((subtotal * discVal) / 100) * 100) / 100 : Math.min(discVal, subtotal)

  const taxableAmount = Math.max(subtotal - discountAmount, 0)
  const taxAmount = Math.round(((taxableAmount * (Number(gstRate) || 0)) / 100) * 100) / 100
  const finalAmount = Math.round((taxableAmount + taxAmount) * 100) / 100

  // Auto-sync amountPaid if user hasn't typed a custom partial value
  useEffect(() => {
    setAmountPaid(finalAmount)
  }, [finalAmount])

  const balanceDue = Math.max(Math.round((finalAmount - (Number(amountPaid) || 0)) * 100) / 100, 0)

  // Search patient handler
  const handleSearchPatient = async (e) => {
    e?.preventDefault()
    if (!patientSearch.trim()) return
    setSearchingPatient(true)
    try {
      const res = await doctorApi.searchPatients(patientSearch.trim())
      if (res.data?.success) {
        setPatientResults(res.data.data || [])
        if ((res.data.data || []).length === 0) {
          toast('No patient found. Please verify Phone / Patient ID.', { icon: 'ℹ️' })
        }
      }
    } catch (err) {
      toast.error('Error searching patient records')
    } finally {
      setSearchingPatient(false)
    }
  }

  // Generate Bill Submit
  const handleGenerateBill = async (e) => {
    e.preventDefault()
    if (!selectedPatient) {
      toast.error('Please search and select a patient to generate bill')
      return
    }

    if (items.some((i) => !i.name.trim() || Number(i.unitPrice) <= 0)) {
      toast.error('Please verify all items have a description and valid price')
      return
    }

    setSubmitting(true)
    try {
      const payload = {
        patientId: selectedPatient.patientId || selectedPatient._id,
        appointmentId: initialAptId || undefined,
        items,
        discountType,
        discountValue,
        gstRate,
        amountPaid: Number(amountPaid) || 0,
        paymentMethod,
        transactionReference,
        notes,
      }

      const res = await doctorApi.createBill(payload)
      if (res.data?.success) {
        const createdBill = res.data.data
        toast.success(`Bill generated successfully! Invoice: ${createdBill.invoiceNumber}`)

        // Trigger PDF download prompt
        if (confirm(`Bill ${createdBill.invoiceNumber} created. Would you like to download the receipt PDF now?`)) {
          await doctorApi.downloadBillPDF(createdBill._id, createdBill.invoiceNumber)
        }

        // Reset and switch to records tab
        setActiveTab('records')
        fetchBills()
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error creating bill')
    } finally {
      setSubmitting(false)
    }
  }

  // Record Partial Payment on existing bill
  const handleRecordPartialPayment = async (e) => {
    e.preventDefault()
    if (!selectedBillForPay) return

    const amt = Number(payAmount)
    if (!amt || amt <= 0) {
      toast.error('Enter a valid payment amount')
      return
    }

    setRecordingPay(true)
    try {
      const res = await doctorApi.recordBillPayment(selectedBillForPay._id, {
        amount: amt,
        paymentMethod: payMethod,
        transactionReference: payRef,
      })

      if (res.data?.success) {
        toast.success(`Payment of ₹${amt} recorded successfully!`)
        setSelectedBillForPay(null)
        setPayAmount('')
        fetchBills()
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error recording payment')
    } finally {
      setRecordingPay(false)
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
              <span className="text-xl">🧾</span>
              <h1 className="text-2xl font-black text-gray-900 tracking-tight">OPD Clinical Billing & Invoicing</h1>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                Multi-Item Billing
              </span>
            </div>
            <p className="text-xs text-gray-500">
              Generate itemized bills for consultations, diagnostics, and procedures with partial payment support and GST receipts.
            </p>
          </div>

          {/* Tab Selector */}
          <div className="flex items-center p-1 bg-white rounded-2xl border border-gray-200 self-start md:self-auto shadow-xs">
            <button
              type="button"
              onClick={() => setActiveTab('generate')}
              className={`text-xs font-black uppercase tracking-wider px-4 py-2 rounded-xl transition ${
                activeTab === 'generate'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              + Generate New Bill
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('records')}
              className={`text-xs font-black uppercase tracking-wider px-4 py-2 rounded-xl transition ${
                activeTab === 'records'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Billing Records & Invoices
            </button>
          </div>
        </div>

        {/* TAB 1: GENERATE NEW BILL */}
        {activeTab === 'generate' && (
          <form onSubmit={handleGenerateBill} className="space-y-6">
            {/* STEP 1: PATIENT SELECTION */}
            <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-xs">
              <h2 className="text-sm font-black uppercase tracking-wider text-gray-900 mb-3 flex items-center gap-2">
                <span>👤</span> 1. Select Patient For Invoicing
              </h2>

              {!selectedPatient ? (
                <div>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      type="text"
                      placeholder="Search patient by mobile number, name, or Patient ID..."
                      value={patientSearch}
                      onChange={(e) => setPatientSearch(e.target.value)}
                      className="flex-1 text-xs rounded-xl border border-gray-200 bg-gray-50/50 px-4 py-3 focus:bg-white focus:border-indigo-600 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSearchPatient}
                      disabled={searchingPatient || !patientSearch.trim()}
                      className="text-xs font-bold px-6 py-3 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 transition cursor-pointer"
                    >
                      {searchingPatient ? 'Searching...' : 'Find Patient'}
                    </button>
                  </div>

                  {patientResults.length > 0 && (
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {patientResults.map((p) => (
                        <div
                          key={p._id}
                          onClick={() => {
                            setSelectedPatient(p)
                            setPatientResults([])
                          }}
                          className="p-3 rounded-xl border border-gray-200 bg-gray-50 hover:bg-indigo-50/50 hover:border-indigo-400 transition cursor-pointer flex items-center justify-between"
                        >
                          <div>
                            <span className="text-xs font-bold text-gray-900">{p.name}</span>
                            <p className="text-[11px] text-gray-500">
                              ID: {p.patientId || p._id} • Phone: {p.phone || 'N/A'}
                            </p>
                          </div>
                          <span className="text-xs font-bold text-indigo-600">Select →</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-4 rounded-2xl border-2 border-emerald-500 bg-emerald-50/40 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider block">
                      Billed Patient Particulars
                    </span>
                    <h3 className="text-base font-black text-gray-900 mt-0.5">{selectedPatient.name}</h3>
                    <p className="text-xs text-gray-600 mt-0.5">
                      Patient ID: <span className="font-bold">{selectedPatient.patientId || selectedPatient._id}</span>{' '}
                      • Phone: {selectedPatient.phone || 'N/A'} • Age: {selectedPatient.age || 'N/A'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPatient(null)}
                    className="text-xs font-bold text-rose-600 hover:text-rose-800 border border-rose-200 px-3 py-1.5 rounded-xl bg-white transition cursor-pointer"
                  >
                    Change Patient
                  </button>
                </div>
              )}
            </div>

            {/* STEP 2: MULTI-ITEM BILL BUILDER */}
            <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-sm font-black uppercase tracking-wider text-gray-900 flex items-center gap-2">
                    <span>🛒</span> 2. Services, Investigations & Charges
                  </h2>
                  <p className="text-xs text-gray-400">Add multiple service line items with quantities and unit rates.</p>
                </div>

                {/* Quick Add Presets */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() =>
                      handleAddItem({
                        itemType: 'investigation',
                        name: 'Digital X-Ray (Chest PA View)',
                        category: 'Radiology',
                        quantity: 1,
                        unitPrice: 400,
                        totalPrice: 400,
                        notes: '',
                      })
                    }
                    className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100 transition cursor-pointer"
                  >
                    + X-Ray (₹400)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleAddItem({
                        itemType: 'investigation',
                        name: 'CBC (Complete Blood Count)',
                        category: 'Pathology',
                        quantity: 1,
                        unitPrice: 350,
                        totalPrice: 350,
                        notes: '',
                      })
                    }
                    className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 transition cursor-pointer"
                  >
                    + CBC Test (₹350)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleAddItem({
                        itemType: 'procedure',
                        name: 'Wound Dressing / Minor Procedure',
                        category: 'Procedure',
                        quantity: 1,
                        unitPrice: 250,
                        totalPrice: 250,
                        notes: '',
                      })
                    }
                    className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 transition cursor-pointer"
                  >
                    + Procedure (₹250)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddItem()}
                    className="text-[11px] font-bold px-3 py-1 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition cursor-pointer shadow-xs"
                  >
                    + Custom Item
                  </button>
                </div>
              </div>

              {/* Items Table */}
              <div className="space-y-3">
                {items.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-2xl border border-gray-100 bg-gray-50/70 flex flex-col md:flex-row items-start md:items-center gap-3"
                  >
                    <span className="text-xs font-black text-indigo-700 w-6 shrink-0">#{idx + 1}</span>

                    {/* Item Type */}
                    <div className="w-full md:w-36">
                      <label className="block text-[10px] font-bold text-gray-500 mb-0.5">Type</label>
                      <select
                        value={item.itemType}
                        onChange={(e) => handleItemChange(idx, 'itemType', e.target.value)}
                        className="w-full text-xs rounded-xl border border-gray-200 bg-white px-2.5 py-2 font-medium focus:border-indigo-600 focus:outline-none"
                      >
                        <option value="consultation">Consultation</option>
                        <option value="investigation">Investigation</option>
                        <option value="procedure">Procedure</option>
                        <option value="medicine">Medicine</option>
                        <option value="other">Other</option>
                      </select>
                    </div>

                    {/* Service Name */}
                    <div className="flex-1 w-full">
                      <label className="block text-[10px] font-bold text-gray-500 mb-0.5">Service Description *</label>
                      <input
                        type="text"
                        placeholder="e.g. Outpatient Specialist Consultation"
                        value={item.name}
                        onChange={(e) => handleItemChange(idx, 'name', e.target.value)}
                        className="w-full text-xs rounded-xl border border-gray-200 bg-white px-3 py-2 font-bold focus:border-indigo-600 focus:outline-none"
                      />
                    </div>

                    {/* Quantity */}
                    <div className="w-20">
                      <label className="block text-[10px] font-bold text-gray-500 mb-0.5">Qty</label>
                      <input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                        className="w-full text-xs rounded-xl border border-gray-200 bg-white px-2.5 py-2 text-center font-bold focus:border-indigo-600 focus:outline-none"
                      />
                    </div>

                    {/* Unit Rate */}
                    <div className="w-28">
                      <label className="block text-[10px] font-bold text-gray-500 mb-0.5">Rate (₹)</label>
                      <input
                        type="number"
                        min="0"
                        step="10"
                        value={item.unitPrice}
                        onChange={(e) => handleItemChange(idx, 'unitPrice', e.target.value)}
                        className="w-full text-xs rounded-xl border border-gray-200 bg-white px-2.5 py-2 text-right font-bold focus:border-indigo-600 focus:outline-none"
                      />
                    </div>

                    {/* Total Price */}
                    <div className="w-28 text-right self-center md:self-auto pt-2 md:pt-0">
                      <span className="text-[10px] font-bold text-gray-400 block">Total</span>
                      <span className="text-sm font-black text-gray-900">₹{item.totalPrice}</span>
                    </div>

                    {/* Delete Item */}
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="text-gray-400 hover:text-rose-600 p-1 self-center md:self-auto cursor-pointer"
                        title="Remove Item"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* STEP 3: FINANCIAL CALCULATIONS & PAYMENT */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Discount & Taxes Settings */}
              <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-xs space-y-4">
                <h3 className="text-xs font-black uppercase tracking-wider text-gray-900">
                  Adjustments, Discounts & Taxes
                </h3>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">Discount Mode</label>
                    <select
                      value={discountType}
                      onChange={(e) => setDiscountType(e.target.value)}
                      className="w-full text-xs rounded-xl border border-gray-200 bg-white p-2.5 font-medium focus:border-indigo-600 focus:outline-none"
                    >
                      <option value="flat">Flat Amount (₹)</option>
                      <option value="percentage">Percentage (%)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">Discount Value</label>
                    <input
                      type="number"
                      min="0"
                      value={discountValue}
                      onChange={(e) => setDiscountValue(Number(e.target.value) || 0)}
                      className="w-full text-xs rounded-xl border border-gray-200 bg-white p-2.5 font-bold focus:border-indigo-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    GST Rate (Healthcare Consultation Standard: 0% Exempt)
                  </label>
                  <select
                    value={gstRate}
                    onChange={(e) => setGstRate(Number(e.target.value) || 0)}
                    className="w-full text-xs rounded-xl border border-gray-200 bg-white p-2.5 font-medium focus:border-indigo-600 focus:outline-none"
                  >
                    <option value={0}>0% — Healthcare Services Exempt</option>
                    <option value={5}>5% — Diagnostic / Special Services</option>
                    <option value={12}>12% — Standard Medical Devices</option>
                    <option value={18}>18% — Non-exempt Wellness Services</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Internal Clinical Notes</label>
                  <textarea
                    rows="2"
                    placeholder="Optional notes or remarks regarding this invoice..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full text-xs rounded-xl border border-gray-200 bg-white p-2.5 focus:border-indigo-600 focus:outline-none"
                  />
                </div>
              </div>

              {/* Final Summary & Payment Collector */}
              <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-xs flex flex-col justify-between">
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-gray-900 mb-3">
                    Billing Summary & Payment
                  </h3>

                  <div className="space-y-2 text-xs border-b border-gray-100 pb-3 mb-3">
                    <div className="flex justify-between text-gray-600">
                      <span>Subtotal ({items.length} services):</span>
                      <span className="font-bold text-gray-900">₹{subtotal.toFixed(2)}</span>
                    </div>

                    {discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-600 font-bold">
                        <span>Discount ({discountType === 'percentage' ? `${discountValue}%` : 'Flat'}):</span>
                        <span>- ₹{discountAmount.toFixed(2)}</span>
                      </div>
                    )}

                    {gstRate > 0 && (
                      <div className="flex justify-between text-gray-600">
                        <span>GST ({gstRate}%):</span>
                        <span className="font-bold text-gray-900">+ ₹{taxAmount.toFixed(2)}</span>
                      </div>
                    )}

                    <div className="flex justify-between text-base font-black text-gray-900 pt-2 border-t border-gray-100">
                      <span>Final Payable Amount:</span>
                      <span className="text-indigo-600">₹{finalAmount.toFixed(2)}</span>
                    </div>
                  </div>

                  {/* Partial Payment inputs */}
                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">Amount Paid Now (₹)</label>
                      <input
                        type="number"
                        min="0"
                        max={finalAmount}
                        value={amountPaid}
                        onChange={(e) => setAmountPaid(e.target.value)}
                        className="w-full text-xs rounded-xl border border-gray-200 bg-white p-2.5 font-black text-emerald-700 focus:border-emerald-600 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">Balance Due (₹)</label>
                      <input
                        type="text"
                        disabled
                        value={`₹${balanceDue.toFixed(2)}`}
                        className={`w-full text-xs rounded-xl border p-2.5 font-black ${
                          balanceDue > 0
                            ? 'bg-rose-50 border-rose-200 text-rose-700'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        }`}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">Payment Mode</label>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="w-full text-xs rounded-xl border border-gray-200 bg-white p-2.5 font-bold focus:border-indigo-600 focus:outline-none"
                      >
                        <option value="cash">Cash Payment</option>
                        <option value="upi">UPI (GPay / PhonePe / Paytm)</option>
                        <option value="card">Debit / Credit Card</option>
                        <option value="online">Online Banking</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">Txn Ref / UTR (Optional)</label>
                      <input
                        type="text"
                        placeholder="e.g. UPI Ref #402914..."
                        value={transactionReference}
                        onChange={(e) => setTransactionReference(e.target.value)}
                        className="w-full text-xs rounded-xl border border-gray-200 bg-white p-2.5 focus:border-indigo-600 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-4 mt-4 border-t border-gray-100">
                  <button
                    type="submit"
                    disabled={submitting || !selectedPatient}
                    className="w-full text-xs font-black uppercase tracking-wider py-3.5 rounded-2xl bg-indigo-600 text-white hover:bg-indigo-700 transition cursor-pointer shadow-md shadow-indigo-200 flex items-center justify-center gap-2"
                  >
                    {submitting ? 'Generating Invoice...' : 'Generate & Issue OPD Bill →'}
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}

        {/* TAB 2: BILLING RECORDS & INVOICES */}
        {activeTab === 'records' && (
          <div className="space-y-6">
            {/* Filter & Search Bar */}
            <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className={`text-xs font-bold px-3 py-1.5 rounded-xl transition ${
                    statusFilter === 'all' ? 'bg-indigo-600 text-white shadow-xs' : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  All Statuses
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('paid')}
                  className={`text-xs font-bold px-3 py-1.5 rounded-xl transition ${
                    statusFilter === 'paid' ? 'bg-emerald-600 text-white shadow-xs' : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  Paid
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('partially-paid')}
                  className={`text-xs font-bold px-3 py-1.5 rounded-xl transition ${
                    statusFilter === 'partially-paid'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  Partially Paid
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('pending')}
                  className={`text-xs font-bold px-3 py-1.5 rounded-xl transition ${
                    statusFilter === 'pending' ? 'bg-rose-600 text-white shadow-xs' : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  Pending
                </button>
              </div>

              <div className="w-full sm:w-72">
                <input
                  type="text"
                  placeholder="Search invoice, patient, or payment ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyUp={(e) => e.key === 'Enter' && fetchBills()}
                  className="w-full text-xs rounded-xl border border-gray-200 bg-gray-50/50 px-3 py-2 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {/* Invoices List */}
            {loadingBills ? (
              <div className="bg-white rounded-3xl p-12 text-center border border-gray-100">
                <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mx-auto mb-3" />
                <p className="text-xs font-bold text-gray-500">Loading bill records...</p>
              </div>
            ) : bills.length === 0 ? (
              <div className="bg-white rounded-3xl p-12 text-center border border-gray-100">
                <p className="text-xs font-bold text-gray-500">No billing records found matching this criteria.</p>
              </div>
            ) : (
              <div className="bg-white rounded-3xl border border-gray-100 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-gray-50/70 border-b border-gray-100 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                      <tr>
                        <th className="py-3 px-4">Invoice No</th>
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4">Patient Particulars</th>
                        <th className="py-3 px-4">Services</th>
                        <th className="py-3 px-4 text-right">Final Amount</th>
                        <th className="py-3 px-4 text-right">Amount Paid</th>
                        <th className="py-3 px-4 text-right">Balance Due</th>
                        <th className="py-3 px-4">Status & Mode</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {bills.map((bill) => {
                        const isPartial = bill.paymentStatus === 'partially-paid'
                        const isPaid = bill.paymentStatus === 'paid'

                        return (
                          <tr key={bill._id} className="hover:bg-gray-50/40">
                            <td className="py-3 px-4 font-black text-gray-900">
                              {bill.invoiceNumber}
                              {bill.paymentId && (
                                <span className="block text-[10px] font-normal text-gray-400">{bill.paymentId}</span>
                              )}
                            </td>

                            <td className="py-3 px-4 text-gray-600">
                              {new Date(bill.createdAt).toLocaleDateString()}
                            </td>

                            <td className="py-3 px-4">
                              <span className="font-bold text-gray-900 block">{bill.patient?.name || 'Walk-in'}</span>
                              <span className="text-[10px] text-gray-400">
                                ID: {bill.patient?.patientId || bill.patient?._id}
                              </span>
                            </td>

                            <td className="py-3 px-4 text-gray-600">
                              <span className="font-semibold">{bill.items?.length || 1} item(s)</span>
                              <span className="block text-[10px] text-gray-400 truncate max-w-[140px]">
                                {bill.items?.map((i) => i.name).join(', ')}
                              </span>
                            </td>

                            <td className="py-3 px-4 text-right font-black text-gray-900">₹{bill.finalAmount}</td>
                            <td className="py-3 px-4 text-right font-bold text-emerald-700">₹{bill.amountPaid}</td>
                            <td className="py-3 px-4 text-right font-bold text-rose-600">
                              {bill.balanceDue > 0 ? `₹${bill.balanceDue}` : '-'}
                            </td>

                            <td className="py-3 px-4">
                              <span
                                className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full inline-block ${
                                  isPaid
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : isPartial
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-rose-100 text-rose-800'
                                }`}
                              >
                                {bill.paymentStatus}
                              </span>
                              <span className="block text-[10px] text-gray-400 uppercase mt-0.5 font-semibold">
                                {bill.paymentMethod}
                              </span>
                            </td>

                            <td className="py-3 px-4 text-right space-x-2">
                              {bill.balanceDue > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedBillForPay(bill)
                                    setPayAmount(String(bill.balanceDue))
                                  }}
                                  className="text-[11px] font-bold text-amber-600 hover:text-amber-800 cursor-pointer"
                                >
                                  + Record Pay
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => doctorApi.downloadBillPDF(bill._id, bill.invoiceNumber)}
                                className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                              >
                                PDF ↗
                              </button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* PARTIAL / BALANCE PAYMENT MODAL */}
      {selectedBillForPay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-black text-gray-900">Record Payment on Bill</h3>
              <button
                type="button"
                onClick={() => setSelectedBillForPay(null)}
                className="text-gray-400 hover:text-gray-700"
              >
                ✕
              </button>
            </div>

            <div className="p-3 bg-gray-50 rounded-2xl mb-4 text-xs">
              <p className="text-gray-600">
                Invoice: <span className="font-bold text-gray-900">{selectedBillForPay.invoiceNumber}</span>
              </p>
              <p className="text-gray-600">
                Patient: <span className="font-bold text-gray-900">{selectedBillForPay.patient?.name}</span>
              </p>
              <p className="text-rose-600 font-bold mt-1">
                Outstanding Balance Due: ₹{selectedBillForPay.balanceDue}
              </p>
            </div>

            <form onSubmit={handleRecordPartialPayment} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Payment Amount (₹)</label>
                <input
                  type="number"
                  min="1"
                  max={selectedBillForPay.balanceDue}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full text-xs rounded-xl border border-gray-200 bg-white p-2.5 font-bold focus:border-indigo-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Payment Mode</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="w-full text-xs rounded-xl border border-gray-200 bg-white p-2.5 font-bold focus:border-indigo-600 focus:outline-none"
                >
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                  <option value="online">Online Banking</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Transaction Ref (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. UTR / Receipt Ref"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  className="w-full text-xs rounded-xl border border-gray-200 bg-white p-2.5 focus:border-indigo-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedBillForPay(null)}
                  className="text-xs font-bold px-4 py-2 rounded-xl text-gray-600 hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={recordingPay}
                  className="text-xs font-bold px-5 py-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  {recordingPay ? 'Recording...' : 'Confirm Payment Receipt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

