import React, { useState, useEffect } from 'react'
import toast from 'react-hot-toast'
import {
  Receipt,
  Search,
  Filter,
  Download,
  DollarSign,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  CreditCard,
  Calendar,
  X,
  User,
  Stethoscope,
} from 'lucide-react'
import {
  getBillingDashboard,
  getBills,
  getBillDetails,
  recordBillPayment,
  downloadAdminBillPDF,
} from '../api/adminApi'

export default function BillingManagement() {
  const [dashboardStats, setDashboardStats] = useState(null)
  const [bills, setBills] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingStats, setLoadingStats] = useState(true)

  // Filters
  const [statusFilter, setStatusFilter] = useState('all')
  const [modeFilter, setModeFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  // Modals
  const [selectedBill, setSelectedBill] = useState(null)
  const [loadingDetails, setLoadingDetails] = useState(false)
  const [billToPay, setBillToPay] = useState(null)
  const [payAmount, setPayAmount] = useState('')
  const [payMethod, setPayMethod] = useState('cash')
  const [payRef, setPayRef] = useState('')
  const [recordingPayment, setRecordingPayment] = useState(false)

  // Load dashboard KPIs
  const fetchDashboardStats = async () => {
    setLoadingStats(true)
    try {
      const res = await getBillingDashboard()
      if (res.data?.success) {
        setDashboardStats(res.data.data)
      }
    } catch (err) {
      toast.error('Failed to load billing metrics')
    } finally {
      setLoadingStats(false)
    }
  }

  // Load Bills list
  const fetchBillsList = async () => {
    setLoading(true)
    try {
      const params = {
        status: statusFilter,
        paymentMethod: modeFilter,
        search: searchQuery,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      }
      const res = await getBills(params)
      if (res.data?.success) {
        setBills(res.data.data.bills || [])
      }
    } catch (err) {
      toast.error('Failed to load billing records')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDashboardStats()
  }, [])

  useEffect(() => {
    fetchBillsList()
  }, [statusFilter, modeFilter, startDate, endDate])

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    fetchBillsList()
  }

  const handleClearFilters = () => {
    setStatusFilter('all')
    setModeFilter('all')
    setSearchQuery('')
    setStartDate('')
    setEndDate('')
  }

  // View Bill Details
  const handleOpenDetails = async (billId) => {
    setLoadingDetails(true)
    try {
      const res = await getBillDetails(billId)
      if (res.data?.success) {
        setSelectedBill(res.data.data)
      }
    } catch (err) {
      toast.error('Could not load bill details')
    } finally {
      setLoadingDetails(false)
    }
  }

  // Record Payment Submit
  const handleRecordPaymentSubmit = async (e) => {
    e.preventDefault()
    if (!billToPay) return

    const num = Number(payAmount)
    if (!num || num <= 0) {
      toast.error('Please enter a valid payment amount')
      return
    }

    setRecordingPayment(true)
    try {
      const res = await recordBillPayment(billToPay._id, {
        amount: num,
        paymentMethod: payMethod,
        transactionReference: payRef,
      })

      if (res.data?.success) {
        toast.success(`Payment of ₹${num} recorded successfully!`)
        setBillToPay(null)
        setPayAmount('')
        fetchBillsList()
        fetchDashboardStats()
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error recording payment')
    } finally {
      setRecordingPayment(false)
    }
  }

  // Download PDF
  const handleDownloadPDF = async (billId, invoiceNumber) => {
    try {
      toast.loading('Generating invoice PDF...', { id: 'pdf' })
      await downloadAdminBillPDF(billId, invoiceNumber)
      toast.success('Invoice PDF downloaded', { id: 'pdf' })
    } catch (err) {
      toast.error('Failed to generate PDF invoice', { id: 'pdf' })
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Title & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Receipt className="w-5 h-5" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Billing & Invoicing</h1>
            <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
              Live Accounts
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Audit, track, and manage all outpatient bills, diagnostics fees, and balance payments across the hospital.
          </p>
        </div>
      </div>

      {/* 1. ANALYTICS & SUMMARY KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Billed */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Invoiced Amount</span>
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900">
            {loadingStats ? '...' : `₹${dashboardStats?.totalBilledAmount?.toLocaleString() || 0}`}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">Across all consultations and diagnostics</p>
        </div>

        {/* Total Collected */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider">Total Revenue Collected</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-emerald-700">
            {loadingStats ? '...' : `₹${dashboardStats?.totalCollectedAmount?.toLocaleString() || 0}`}
          </p>
          <p className="text-[11px] text-emerald-600 mt-1">
            Cash, UPI, Card & Online receipts verified
          </p>
        </div>

        {/* Outstanding Balance */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-rose-600 uppercase tracking-wider">Outstanding Balance Due</span>
            <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-rose-600">
            {loadingStats ? '...' : `₹${dashboardStats?.totalBalanceDue?.toLocaleString() || 0}`}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            {dashboardStats?.partiallyPaidBillsCount || 0} partially paid & {dashboardStats?.pendingBillsCount || 0} pending
          </p>
        </div>

        {/* Invoices Count */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total OPD Bills</span>
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900">
            {loadingStats ? '...' : dashboardStats?.totalBillsCount || 0}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            {dashboardStats?.paidBillsCount || 0} Paid • {dashboardStats?.partiallyPaidBillsCount || 0} Partial
          </p>
        </div>
      </div>

      {/* 2. FILTER & SEARCH TOOLBAR */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Search Bar */}
          <form onSubmit={handleSearchSubmit} className="flex-1 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Search by Invoice No (INV-...), Patient Name, Patient ID, or Payment ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full text-xs rounded-xl border border-slate-200 pl-10 pr-4 py-2.5 bg-slate-50 focus:bg-white focus:border-indigo-600 focus:outline-none"
            />
          </form>

          {/* Quick Filters */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Status */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs rounded-xl border border-slate-200 bg-white px-3 py-2 font-medium focus:border-indigo-600 focus:outline-none"
            >
              <option value="all">All Payment Statuses</option>
              <option value="paid">Paid</option>
              <option value="partially-paid">Partially Paid</option>
              <option value="pending">Pending</option>
              <option value="cancelled">Cancelled</option>
            </select>

            {/* Mode */}
            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
              className="text-xs rounded-xl border border-slate-200 bg-white px-3 py-2 font-medium focus:border-indigo-600 focus:outline-none"
            >
              <option value="all">All Payment Modes</option>
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="card">Card</option>
              <option value="online">Online Banking</option>
            </select>

            {/* Date Filters */}
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="text-xs rounded-xl border border-slate-200 bg-white px-2.5 py-2 focus:outline-none"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="text-xs rounded-xl border border-slate-200 bg-white px-2.5 py-2 focus:outline-none"
              />
            </div>

            {(statusFilter !== 'all' || modeFilter !== 'all' || searchQuery || startDate || endDate) && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="text-xs font-bold text-indigo-600 hover:underline px-2"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 3. INVOICES & BILLS DATA TABLE */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-20 text-center text-xs text-slate-400">
            <span className="inline-block animate-spin mr-2">🌀</span>
            Loading billing records...
          </div>
        ) : bills.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-400">
            No bills match your current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 border-b border-slate-200 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Invoice / Payment ID</th>
                  <th className="py-3 px-4">Date & Source</th>
                  <th className="py-3 px-4">Patient Particulars</th>
                  <th className="py-3 px-4">Consultant & Dept</th>
                  <th className="py-3 px-4">Services</th>
                  <th className="py-3 px-4 text-right">Billed (₹)</th>
                  <th className="py-3 px-4 text-right">Paid (₹)</th>
                  <th className="py-3 px-4 text-right">Balance Due (₹)</th>
                  <th className="py-3 px-4">Status & Mode</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bills.map((bill) => {
                  const isPaid = bill.paymentStatus === 'paid'
                  const isPartial = bill.paymentStatus === 'partially-paid'
                  const isWalkIn = bill.source === 'walk-in'

                  return (
                    <tr key={bill._id} className="hover:bg-slate-50/50 transition">
                      {/* Invoice No */}
                      <td className="py-3 px-4">
                        <span className="font-bold text-slate-900 block">{bill.invoiceNumber}</span>
                        {bill.paymentId && (
                          <span className="text-[10px] text-slate-400 font-mono block">{bill.paymentId}</span>
                        )}
                      </td>

                      {/* Date & Source */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="text-slate-700 block">
                          {new Date(bill.createdAt).toLocaleDateString()}
                        </span>
                        <span
                          className={`text-[9px] font-extrabold uppercase px-1.5 py-0.2 rounded-md ${
                            isWalkIn ? 'bg-amber-100 text-amber-800' : 'bg-indigo-100 text-indigo-700'
                          }`}
                        >
                          {isWalkIn ? 'Walk-in' : 'Online'}
                        </span>
                      </td>

                      {/* Patient */}
                      <td className="py-3 px-4">
                        <span className="font-bold text-slate-900 block">{bill.patient?.name || 'Walk-in Patient'}</span>
                        <span className="text-[10px] text-slate-400">
                          ID: {bill.patient?.patientId || bill.patient?._id}
                        </span>
                      </td>

                      {/* Doctor */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-semibold text-slate-800 block">
                          Dr. {bill.doctor?.name?.replace(/^Dr\.\s*/i, '') || 'Assigned Specialist'}
                        </span>
                        <span className="text-[10px] text-slate-400">{bill.doctor?.speciality || 'General OPD'}</span>
                      </td>

                      {/* Services */}
                      <td className="py-3 px-4 max-w-[160px]">
                        <span className="font-semibold text-slate-700 block">{bill.items?.length || 1} Item(s)</span>
                        <span className="text-[10px] text-slate-400 truncate block">
                          {bill.items?.map((i) => i.name).join(', ')}
                        </span>
                      </td>

                      {/* Amounts */}
                      <td className="py-3 px-4 text-right font-bold text-slate-900">
                        ₹{bill.finalAmount?.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-700">
                        ₹{bill.amountPaid?.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-rose-600">
                        {bill.balanceDue > 0 ? `₹${bill.balanceDue.toFixed(2)}` : '-'}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4 whitespace-nowrap">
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
                        <span className="text-[10px] text-slate-400 uppercase font-semibold block mt-0.5">
                          {bill.paymentMethod}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenDetails(bill._id)}
                          className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 px-2 py-1 rounded-lg hover:bg-indigo-50 transition"
                          title="View Itemized Breakdown"
                        >
                          Details
                        </button>
                        {bill.balanceDue > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setBillToPay(bill)
                              setPayAmount(String(bill.balanceDue))
                            }}
                            className="text-[11px] font-bold text-amber-600 hover:text-amber-800 px-2 py-1 rounded-lg hover:bg-amber-50 transition"
                            title="Collect Balance"
                          >
                            + Pay
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDownloadPDF(bill._id, bill.invoiceNumber)}
                          className="text-[11px] font-bold text-emerald-600 hover:text-emerald-800 px-2 py-1 rounded-lg hover:bg-emerald-50 transition"
                          title="Download Receipt PDF"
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
        )}
      </div>

      {/* BILL DETAILS MODAL */}
      {selectedBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="relative w-full max-w-2xl bg-white rounded-3xl p-6 shadow-2xl border border-slate-200 my-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
              <div>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                  Clinical Tax Invoice & Receipt
                </span>
                <h3 className="text-lg font-bold text-slate-900 mt-1">Invoice #{selectedBill.invoiceNumber}</h3>
                <p className="text-xs text-slate-400">
                  Created: {new Date(selectedBill.createdAt).toLocaleString()} • Source: {(selectedBill.source || 'OPD').toUpperCase()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBill(null)}
                className="text-slate-400 hover:text-slate-700 p-2 rounded-xl hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Patient & Doctor Box */}
            <div className="grid grid-cols-2 gap-4 p-3 bg-slate-50 rounded-2xl text-xs mb-4">
              <div>
                <span className="text-slate-400 font-semibold block text-[10px]">BILLED PATIENT</span>
                <span className="font-bold text-slate-900">{selectedBill.patient?.name}</span>
                <span className="text-slate-500 block">
                  ID: {selectedBill.patient?.patientId || selectedBill.patient?._id} • Phone: {selectedBill.patient?.phone || 'N/A'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 font-semibold block text-[10px]">ATTENDING CONSULTANT</span>
                <span className="font-bold text-slate-900">Dr. {selectedBill.doctor?.name?.replace(/^Dr\.\s*/i, '')}</span>
                <span className="text-slate-500 block">{selectedBill.doctor?.speciality || 'General Medicine'}</span>
              </div>
            </div>

            {/* Line Items Table */}
            <div className="border border-slate-200 rounded-2xl overflow-hidden mb-4">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase">
                  <tr>
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">Service Description</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3 text-center">Qty</th>
                    <th className="py-2.5 px-3 text-right">Rate</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedBill.items?.map((item, idx) => (
                    <tr key={idx}>
                      <td className="py-2 px-3 text-slate-400 font-bold">{idx + 1}</td>
                      <td className="py-2 px-3 font-semibold text-slate-900">{item.name}</td>
                      <td className="py-2 px-3 text-slate-500 uppercase text-[10px]">{item.category || item.itemType}</td>
                      <td className="py-2 px-3 text-center text-slate-700">{item.quantity}</td>
                      <td className="py-2 px-3 text-right text-slate-700">₹{item.unitPrice}</td>
                      <td className="py-2 px-3 text-right font-bold text-slate-900">₹{item.totalPrice}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Calculations Breakdown */}
            <div className="bg-slate-50 p-4 rounded-2xl space-y-1.5 text-xs mb-4">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal:</span>
                <span className="font-bold text-slate-900">₹{selectedBill.subtotal?.toFixed(2)}</span>
              </div>
              {selectedBill.discount?.amount > 0 && (
                <div className="flex justify-between text-emerald-600 font-bold">
                  <span>Discount:</span>
                  <span>- ₹{selectedBill.discount.amount.toFixed(2)}</span>
                </div>
              )}
              {selectedBill.taxDetails?.taxAmount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>GST ({selectedBill.taxDetails.gstRate}%):</span>
                  <span className="font-bold text-slate-900">+ ₹{selectedBill.taxDetails.taxAmount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
                <span>Final Amount:</span>
                <span className="text-indigo-600">₹{selectedBill.finalAmount?.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-xs font-bold text-emerald-700">
                <span>Amount Paid:</span>
                <span>₹{selectedBill.amountPaid?.toFixed(2)}</span>
              </div>
              {selectedBill.balanceDue > 0 && (
                <div className="flex justify-between text-xs font-bold text-rose-600">
                  <span>Balance Due:</span>
                  <span>₹{selectedBill.balanceDue?.toFixed(2)}</span>
                </div>
              )}
            </div>

            {/* Payment History Audit Trail */}
            {selectedBill.payments && selectedBill.payments.length > 0 && (
              <div className="mb-4">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                  Payment Transactions Log ({selectedBill.payments.length})
                </span>
                <div className="space-y-1.5">
                  {selectedBill.payments.map((p, pIdx) => (
                    <div
                      key={pIdx}
                      className="p-2.5 rounded-xl border border-slate-200 bg-white text-xs flex items-center justify-between"
                    >
                      <div>
                        <span className="font-mono font-bold text-slate-800">{p.paymentId}</span>
                        <span className="text-slate-400 text-[11px] block">
                          {new Date(p.paidAt).toLocaleString()} • {p.paymentMethod?.toUpperCase()} • Received by:{' '}
                          {p.receivedBy}
                        </span>
                      </div>
                      <span className="font-bold text-emerald-700 text-sm">₹{p.amount?.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Footer Buttons */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedBill(null)}
                className="text-xs font-bold px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => handleDownloadPDF(selectedBill._id, selectedBill.invoiceNumber)}
                className="text-xs font-bold px-4 py-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 flex items-center gap-1.5 shadow-xs"
              >
                <Download className="w-3.5 h-3.5" /> Download Official Receipt PDF
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RECORD PAYMENT MODAL */}
      {billToPay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-900">Record Payment on Bill</h3>
              <button type="button" onClick={() => setBillToPay(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-slate-50 rounded-2xl mb-4 text-xs space-y-1">
              <p className="text-slate-600">
                Invoice No: <span className="font-bold text-slate-900">{billToPay.invoiceNumber}</span>
              </p>
              <p className="text-slate-600">
                Patient: <span className="font-bold text-slate-900">{billToPay.patient?.name}</span>
              </p>
              <p className="text-rose-600 font-bold pt-1 border-t border-slate-200">
                Outstanding Balance Due: ₹{billToPay.balanceDue}
              </p>
            </div>

            <form onSubmit={handleRecordPaymentSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Amount to Collect (₹)</label>
                <input
                  type="number"
                  min="1"
                  max={billToPay.balanceDue}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full text-xs rounded-xl border border-slate-200 bg-white p-2.5 font-bold focus:border-indigo-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Payment Method</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="w-full text-xs rounded-xl border border-slate-200 bg-white p-2.5 font-bold focus:border-indigo-600 focus:outline-none"
                >
                  <option value="cash">Cash Payment</option>
                  <option value="upi">UPI (GPay / PhonePe / Paytm)</option>
                  <option value="card">Debit / Credit Card</option>
                  <option value="online">Net Banking</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Transaction Ref / UTR (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Bank UTR / Receipt No"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  className="w-full text-xs rounded-xl border border-slate-200 bg-white p-2.5 focus:border-indigo-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBillToPay(null)}
                  className="text-xs font-bold px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={recordingPayment}
                  className="text-xs font-bold px-5 py-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs"
                >
                  {recordingPayment ? 'Recording...' : 'Confirm Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

