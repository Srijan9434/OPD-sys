import exceljs from 'exceljs'
import PDFDocument from 'pdfkit'
import Appointment from '../models/Appointments.js'
import Doctor from '../models/Doctor.js'
import User from '../models/User.js'
import Bill from '../models/Bill.js'

/**
 * Resolves date filter strings into { startDate: 'YYYY-MM-DD', endDate: 'YYYY-MM-DD', label: string }
 */
export const resolveDateRange = ({ filter, startDate, endDate, date, month, year }) => {
  const now = new Date()
  const toYMD = (d) => d.toISOString().split('T')[0]

  let resolvedStart = ''
  let resolvedEnd = ''
  let label = ''

  switch (filter) {
    case 'today': {
      resolvedStart = toYMD(now)
      resolvedEnd = resolvedStart
      label = `Today (${resolvedStart})`
      break
    }
    case 'tomorrow': {
      const tmrw = new Date(now)
      tmrw.setDate(tmrw.getDate() + 1)
      resolvedStart = toYMD(tmrw)
      resolvedEnd = resolvedStart
      label = `Tomorrow (${resolvedStart})`
      break
    }
    case 'yesterday': {
      const yest = new Date(now)
      yest.setDate(yest.getDate() - 1)
      resolvedStart = toYMD(yest)
      resolvedEnd = resolvedStart
      label = `Yesterday (${resolvedStart})`
      break
    }
    case 'this_week': {
      const currentDay = now.getDay()
      const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay
      const monday = new Date(now)
      monday.setDate(now.getDate() + diffToMonday)

      const sunday = new Date(monday)
      sunday.setDate(monday.getDate() + 6)

      resolvedStart = toYMD(monday)
      resolvedEnd = toYMD(sunday)
      label = `This Week (${resolvedStart} to ${resolvedEnd})`
      break
    }
    case 'this_month': {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1)
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0)
      resolvedStart = toYMD(firstDay)
      resolvedEnd = toYMD(lastDay)
      label = `This Month (${firstDay.toLocaleString('default', { month: 'long', year: 'numeric' })})`
      break
    }
    case 'prev_month': {
      const firstDay = new Date(now.getFullYear(), now.getMonth() - 1, 1)
      const lastDay = new Date(now.getFullYear(), now.getMonth(), 0)
      resolvedStart = toYMD(firstDay)
      resolvedEnd = toYMD(lastDay)
      label = `Previous Month (${firstDay.toLocaleString('default', { month: 'long', year: 'numeric' })})`
      break
    }
    case 'date': {
      const targetDate = date || toYMD(now)
      resolvedStart = targetDate
      resolvedEnd = targetDate
      label = `Selected Date (${targetDate})`
      break
    }
    case 'month_year': {
      const targetYear = parseInt(year, 10) || now.getFullYear()
      const targetMonth = parseInt(month, 10) ? parseInt(month, 10) - 1 : now.getMonth()
      const firstDay = new Date(targetYear, targetMonth, 1)
      const lastDay = new Date(targetYear, targetMonth + 1, 0)
      resolvedStart = toYMD(firstDay)
      resolvedEnd = toYMD(lastDay)
      label = `${firstDay.toLocaleString('default', { month: 'long', year: 'numeric' })}`
      break
    }
    case 'custom':
    default: {
      resolvedStart = startDate || toYMD(now)
      resolvedEnd = endDate || resolvedStart
      label = `Custom Period (${resolvedStart} to ${resolvedEnd})`
      break
    }
  }

  return { startDate: resolvedStart, endDate: resolvedEnd, label }
}

/**
 * Computes complete OPD reporting statistics for the given date range and optional doctor.
 */
export const buildOpdReportData = async ({ filter, startDate, endDate, date, month, year, doctorId }) => {
  const range = resolveDateRange({ filter, startDate, endDate, date, month, year })

  // Query conditions for appointments
  const query = {
    date: { $gte: range.startDate, $lte: range.endDate },
  }

  let selectedDoctor = null
  if (doctorId && doctorId !== 'all') {
    query.doctor = doctorId
    selectedDoctor = await Doctor.findById(doctorId).select('name speciality fee available image')
  }

  // Fetch all matching appointments
  const appointments = await Appointment.find(query)
    .populate('patient', 'name email phone age gender patientId createdAt')
    .populate('doctor', 'name speciality fee degree available')
    .populate('bill')
    .sort({ date: 1, slot: 1 })
    .lean()

  // 1. APPOINTMENT & VISIT STATISTICS (Online vs Walk-in)
  const appointmentStats = {
    total: appointments.length,
    totalVisits: appointments.length,
    onlineCount: 0,
    walkInCount: 0,
    completed: 0,
    pending: 0,
    confirmed: 0,
    waiting: 0,
    inConsultation: 0,
    cancelled: 0,
    rejected: 0,
    doctorUnavailable: 0,
  }

  appointments.forEach((apt) => {
    if (apt.source === 'walk-in') {
      appointmentStats.walkInCount++
    } else {
      appointmentStats.onlineCount++
    }

    switch (apt.status) {
      case 'completed':
        appointmentStats.completed++
        break
      case 'pending':
        appointmentStats.pending++
        break
      case 'confirmed':
        appointmentStats.confirmed++
        break
      case 'waiting':
        appointmentStats.waiting++
        break
      case 'in-consultation':
        appointmentStats.inConsultation++
        break
      case 'cancelled':
        appointmentStats.cancelled++
        break
      case 'rejected':
        appointmentStats.rejected++
        break
      case 'doctor-unavailable':
        appointmentStats.doctorUnavailable++
        break
      default:
        break
    }
  })

  // 2. PATIENT STATISTICS
  const patientMap = new Map()
  appointments.forEach((apt) => {
    if (apt.patient?._id) {
      const pId = apt.patient._id.toString()
      if (!patientMap.has(pId)) {
        patientMap.set(pId, {
          patient: apt.patient,
          appointmentCount: 0,
          completedCount: 0,
          totalPaid: 0,
        })
      }
      const entry = patientMap.get(pId)
      entry.appointmentCount++
      if (apt.status === 'completed') entry.completedCount++
      const paid = apt.bill ? apt.bill.amountPaid : apt.payment?.status === 'paid' ? (apt.payment?.amount || apt.doctor?.fee || 0) : 0
      entry.totalPaid += paid
    }
  })

  const totalPatientsInPeriod = patientMap.size
  let newPatientsCount = 0
  let returningPatientsCount = 0

  const startDateTime = new Date(`${range.startDate}T00:00:00.000Z`)

  patientMap.forEach(({ patient }) => {
    if (patient?.createdAt) {
      const created = new Date(patient.createdAt)
      if (created >= startDateTime) {
        newPatientsCount++
      } else {
        returningPatientsCount++
      }
    } else {
      returningPatientsCount++
    }
  })

  // 3. DOCTOR STATISTICS
  const allDoctors = await Doctor.find({ isDeleted: { $ne: true } })
    .select('name speciality fee available degree')
    .lean()

  const doctorStatsMap = new Map()
  allDoctors.forEach((doc) => {
    doctorStatsMap.set(doc._id.toString(), {
      doctorId: doc._id,
      name: doc.name,
      speciality: doc.speciality,
      fee: doc.fee,
      available: doc.available,
      totalAppointments: 0,
      completedConsultations: 0,
      pendingAppointments: 0,
      revenueGenerated: 0,
    })
  })

  appointments.forEach((apt) => {
    if (apt.doctor?._id) {
      const dId = apt.doctor._id.toString()
      if (!doctorStatsMap.has(dId)) {
        doctorStatsMap.set(dId, {
          doctorId: apt.doctor._id,
          name: apt.doctor.name,
          speciality: apt.doctor.speciality,
          fee: apt.doctor.fee || 0,
          available: apt.doctor.available,
          totalAppointments: 0,
          completedConsultations: 0,
          pendingAppointments: 0,
          revenueGenerated: 0,
        })
      }
      const dEntry = doctorStatsMap.get(dId)
      dEntry.totalAppointments++
      if (apt.status === 'completed') dEntry.completedConsultations++
      if (['pending', 'confirmed', 'waiting', 'in-consultation'].includes(apt.status)) {
        dEntry.pendingAppointments++
      }

      const rev = apt.bill ? apt.bill.amountPaid : apt.payment?.status === 'paid' ? (apt.payment?.amount || apt.doctor?.fee || 0) : 0
      dEntry.revenueGenerated += rev
    }
  })

  const doctorList = Array.from(doctorStatsMap.values())
  const relevantDoctorStats = selectedDoctor
    ? doctorList.filter((d) => d.doctorId.toString() === selectedDoctor._id.toString())
    : doctorList

  // 4. FINANCIAL & BILLING STATISTICS (With No Double-Counting)
  let totalRevenue = 0 // Collected cash/payments
  let totalBilled = 0 // Invoiced amounts
  let pendingRevenue = 0 // Balance due
  let consultationRevenue = 0
  let serviceRevenue = 0 // Diagnostic / procedures / investigations
  let paidCount = 0
  let unpaidCount = 0
  const revenueByDateMap = {}
  const revenueByModeMap = { cash: 0, card: 0, online: 0, upi: 0 }

  appointments.forEach((apt) => {
    if (apt.bill) {
      const b = apt.bill
      totalBilled += b.finalAmount || 0
      const paid = b.amountPaid || 0
      totalRevenue += paid
      pendingRevenue += b.balanceDue || 0

      if (paid > 0) {
        paidCount++
        revenueByDateMap[apt.date] = (revenueByDateMap[apt.date] || 0) + paid
        const mode = (b.paymentMethod || 'cash').toLowerCase()
        if (revenueByModeMap[mode] !== undefined) {
          revenueByModeMap[mode] += paid
        } else {
          revenueByModeMap.cash += paid
        }

        // Breakdown items
        if (Array.isArray(b.items)) {
          b.items.forEach((item) => {
            if (item.itemType === 'consultation') {
              consultationRevenue += item.totalPrice || 0
            } else {
              serviceRevenue += item.totalPrice || 0
            }
          })
        } else {
          consultationRevenue += paid
        }
      } else {
        unpaidCount++
      }
    } else {
      // Standard appointment without separate bill
      const fee = apt.payment?.amount || apt.doctor?.fee || 0
      totalBilled += fee
      const mode = (apt.payment?.mode || 'cash').toLowerCase()

      if (apt.payment?.status === 'paid') {
        totalRevenue += fee
        consultationRevenue += fee
        paidCount++
        revenueByDateMap[apt.date] = (revenueByDateMap[apt.date] || 0) + fee
        if (revenueByModeMap[mode] !== undefined) {
          revenueByModeMap[mode] += fee
        } else {
          revenueByModeMap.cash += fee
        }
      } else {
        pendingRevenue += fee
        unpaidCount++
      }
    }
  })

  // Round values
  totalRevenue = Math.round(totalRevenue * 100) / 100
  totalBilled = Math.round(totalBilled * 100) / 100
  pendingRevenue = Math.round(pendingRevenue * 100) / 100
  consultationRevenue = Math.round(consultationRevenue * 100) / 100
  serviceRevenue = Math.round(serviceRevenue * 100) / 100

  return {
    period: range,
    generatedAt: new Date().toISOString(),
    filterApplied: filter,
    selectedDoctor: selectedDoctor
      ? {
          id: selectedDoctor._id,
          name: selectedDoctor.name,
          speciality: selectedDoctor.speciality,
        }
      : null,
    appointmentStats,
    patientStats: {
      totalPatientsInPeriod,
      newPatientsCount,
      returningPatientsCount,
      patients: Array.from(patientMap.values()).map((p) => ({
        id: p.patient._id,
        patientId: p.patient.patientId || `PAT-${String(p.patient._id).slice(-6).toUpperCase()}`,
        name: p.patient.name,
        email: p.patient.email,
        phone: p.patient.phone,
        appointmentCount: p.appointmentCount,
        completedCount: p.completedCount,
        totalPaid: p.totalPaid,
      })),
    },
    doctorStats: relevantDoctorStats,
    financialStats: {
      totalRevenue,
      totalBilled,
      pendingRevenue,
      consultationRevenue,
      serviceRevenue,
      paidCount,
      unpaidCount,
      revenueByDate: Object.entries(revenueByDateMap).map(([dt, amt]) => ({ date: dt, amount: amt })),
      revenueByMode: revenueByModeMap,
    },
    detailedRecords: appointments.map((apt) => ({
      appointmentId: apt._id,
      visitId: apt.visitId || `VIS-${String(apt._id).slice(-8).toUpperCase()}`,
      source: apt.source === 'walk-in' ? 'Walk-in' : 'Online',
      date: apt.date,
      slot: apt.slot,
      status: apt.status,
      patientName: apt.patient?.name || 'Unknown Patient',
      patientId: apt.patient?.patientId || `PAT-${String(apt.patient?._id || '').slice(-6).toUpperCase()}`,
      patientEmail: apt.patient?.email || '',
      patientPhone: apt.patient?.phone || '',
      doctorName: apt.doctor?.name || 'Unknown Doctor',
      speciality: apt.doctor?.speciality || '',
      paymentMode: apt.bill?.paymentMethod || apt.payment?.mode || 'cash',
      paymentStatus: apt.bill?.paymentStatus || apt.payment?.status || 'pending',
      amount: apt.bill ? apt.bill.finalAmount : apt.payment?.amount || apt.doctor?.fee || 0,
      amountPaid: apt.bill ? apt.bill.amountPaid : apt.payment?.status === 'paid' ? (apt.payment?.amount || apt.doctor?.fee || 0) : 0,
      balanceDue: apt.bill ? apt.bill.balanceDue : apt.payment?.status === 'paid' ? 0 : (apt.payment?.amount || apt.doctor?.fee || 0),
      paymentId: apt.bill?.paymentId || apt.payment?.paymentId || 'N/A',
      invoiceNumber: apt.bill?.invoiceNumber || apt.payment?.invoiceNumber || 'N/A',
    })),
  }
}

/**
 * Generates CSV string from report data.
 */
export const exportReportToCSV = (reportData) => {
  const headers = [
    'Appointment ID',
    'Type',
    'Date',
    'Slot',
    'Patient Name',
    'Patient ID',
    'Patient Contact',
    'Doctor Name',
    'Speciality',
    'Status',
    'Payment Mode',
    'Payment Status',
    'Billed (INR)',
    'Paid (INR)',
    'Balance (INR)',
    'Invoice No',
    'Payment ID',
  ]

  const rows = reportData.detailedRecords.map((r) => [
    `"${r.visitId || r.appointmentId}"`,
    `"${r.source}"`,
    `"${r.date}"`,
    `"${r.slot}"`,
    `"${r.patientName.replace(/"/g, '""')}"`,
    `"${r.patientId}"`,
    `"${r.patientPhone}"`,
    `"Dr. ${r.doctorName.replace(/^Dr\.\s*/i, '').replace(/"/g, '""')}"`,
    `"${r.speciality}"`,
    `"${r.status}"`,
    `"${String(r.paymentMode).toUpperCase()}"`,
    `"${String(r.paymentStatus).toUpperCase()}"`,
    r.amount,
    r.amountPaid,
    r.balanceDue,
    `"${r.invoiceNumber}"`,
    `"${r.paymentId}"`,
  ])

  return [headers.join(','), ...rows.map((row) => row.join(','))].join('\n')
}

/**
 * Generates professional multi-worksheet Excel (.xlsx) workbook using exceljs.
 */
export const exportReportToExcel = async (reportData, outputStream) => {
  const workbook = new exceljs.Workbook()
  workbook.creator = 'OPD Clinical Healthcare System'
  workbook.created = new Date()

  // Sheet 1: Executive Summary
  const summarySheet = workbook.addWorksheet('OPD Summary')
  summarySheet.columns = [
    { header: 'Metric', key: 'metric', width: 34 },
    { header: 'Value', key: 'value', width: 28 },
  ]

  summarySheet.addRows([
    { metric: 'OPD Report Period', value: reportData.period.label },
    { metric: 'Report Generated At', value: reportData.generatedAt },
    { metric: 'Scope', value: reportData.selectedDoctor ? `Doctor: Dr. ${reportData.selectedDoctor.name}` : 'All Hospital Departments' },
    { metric: 'Total OPD Visits (All Sources)', value: reportData.appointmentStats.totalVisits },
    { metric: '• Online Appointments', value: reportData.appointmentStats.onlineCount },
    { metric: '• Offline Walk-in Visits', value: reportData.appointmentStats.walkInCount },
    { metric: 'Completed Consultations', value: reportData.appointmentStats.completed },
    { metric: 'Active / Waiting Queue', value: reportData.appointmentStats.pending + reportData.appointmentStats.confirmed + reportData.appointmentStats.waiting },
    { metric: 'Total Patients in Period', value: reportData.patientStats.totalPatientsInPeriod },
    { metric: 'New Patients Registered', value: reportData.patientStats.newPatientsCount },
    { metric: 'Total Billed Amount (INR)', value: `₹${(reportData.financialStats.totalBilled || reportData.financialStats.totalRevenue).toFixed(2)}` },
    { metric: 'Total Collected Revenue (INR)', value: `₹${reportData.financialStats.totalRevenue.toFixed(2)}` },
    { metric: '• Consultation Revenue (INR)', value: `₹${reportData.financialStats.consultationRevenue.toFixed(2)}` },
    { metric: '• Service / Investigation Revenue (INR)', value: `₹${reportData.financialStats.serviceRevenue.toFixed(2)}` },
    { metric: 'Total Outstanding Balance (INR)', value: `₹${reportData.financialStats.pendingRevenue.toFixed(2)}` },
  ])

  summarySheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }
  summarySheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4F46E5' } }

  // Sheet 2: Detailed Appointments Log
  const detailsSheet = workbook.addWorksheet('Visits & Consultations')
  detailsSheet.columns = [
    { header: 'Visit ID', key: 'visitId', width: 20 },
    { header: 'Source', key: 'source', width: 14 },
    { header: 'Date', key: 'date', width: 14 },
    { header: 'Slot', key: 'slot', width: 14 },
    { header: 'Patient Name', key: 'patientName', width: 22 },
    { header: 'Patient Phone', key: 'patientPhone', width: 18 },
    { header: 'Attending Doctor', key: 'doctorName', width: 22 },
    { header: 'Speciality', key: 'speciality', width: 20 },
    { header: 'Status', key: 'status', width: 16 },
    { header: 'Payment Mode', key: 'paymentMode', width: 14 },
    { header: 'Payment Status', key: 'paymentStatus', width: 16 },
    { header: 'Billed (INR)', key: 'amount', width: 14 },
    { header: 'Paid (INR)', key: 'amountPaid', width: 14 },
    { header: 'Balance (INR)', key: 'balanceDue', width: 14 },
    { header: 'Invoice No', key: 'invoiceNumber', width: 22 },
    { header: 'Payment ID', key: 'paymentId', width: 24 },
  ]

  reportData.detailedRecords.forEach((r) => {
    detailsSheet.addRow({
      visitId: r.visitId,
      source: r.source,
      date: r.date,
      slot: r.slot,
      patientName: r.patientName,
      patientPhone: r.patientPhone,
      doctorName: `Dr. ${r.doctorName.replace(/^Dr\.\s*/i, '')}`,
      speciality: r.speciality,
      status: r.status.toUpperCase(),
      paymentMode: String(r.paymentMode).toUpperCase(),
      paymentStatus: String(r.paymentStatus).toUpperCase(),
      amount: r.amount,
      amountPaid: r.amountPaid,
      balanceDue: r.balanceDue,
      invoiceNumber: r.invoiceNumber,
      paymentId: r.paymentId,
    })
  })

  detailsSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }
  detailsSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4338CA' } }

  // Sheet 3: Doctor Performance
  const docSheet = workbook.addWorksheet('Doctor Performance')
  docSheet.columns = [
    { header: 'Doctor Name', key: 'name', width: 26 },
    { header: 'Speciality', key: 'speciality', width: 22 },
    { header: 'Consultation Fee', key: 'fee', width: 16 },
    { header: 'Availability', key: 'available', width: 16 },
    { header: 'Total Appointments', key: 'totalAppointments', width: 20 },
    { header: 'Completed Consults', key: 'completedConsultations', width: 20 },
    { header: 'Pending in Queue', key: 'pendingAppointments', width: 18 },
    { header: 'Revenue Generated (INR)', key: 'revenueGenerated', width: 24 },
  ]

  reportData.doctorStats.forEach((d) => {
    docSheet.addRow({
      name: `Dr. ${d.name.replace(/^Dr\.\s*/i, '')}`,
      speciality: d.speciality,
      fee: `₹${d.fee}`,
      available: d.available ? 'Active / On-Duty' : 'On Leave / Unavailable',
      totalAppointments: d.totalAppointments,
      completedConsultations: d.completedConsultations,
      pendingAppointments: d.pendingAppointments,
      revenueGenerated: `₹${d.revenueGenerated.toFixed(2)}`,
    })
  })

  docSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }
  docSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0284C7' } }

  await workbook.xlsx.write(outputStream)
}

/**
 * Generates an executive PDF report of the OPD module using pdfkit.
 */
export const exportReportToPDF = (reportData, outputStream) => {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 36,
        info: {
          Title: `OPD-Report-${reportData.period.startDate}`,
          Author: 'OPD Clinical Care Management System',
        },
      })

      doc.on('error', reject)
      doc.pipe(outputStream)
      outputStream.on('finish', resolve)

      const primaryColor = '#4338CA'
      const darkSlate = '#0F172A'
      const lightSlate = '#475569'
      const borderColor = '#CBD5E1'
      const bgCard = '#F8FAFC'

      // Title & Header
      doc.rect(36, 36, 523, 60).fill(bgCard)
      doc.rect(36, 36, 6, 60).fill(primaryColor)

      doc
        .font('Helvetica-Bold')
        .fontSize(16)
        .fillColor(primaryColor)
        .text('OPD EXECUTIVE ANALYTICAL REPORT', 52, 46)

      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor(lightSlate)
        .text(`Reporting Period: ${reportData.period.label}`, 52, 66)
        .text(
          `Scope: ${reportData.selectedDoctor ? `Dr. ${reportData.selectedDoctor.name} (${reportData.selectedDoctor.speciality})` : 'Comprehensive All-Doctor OPD'}`,
          52,
          78
        )

      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(lightSlate)
        .text(`Generated: ${new Date(reportData.generatedAt).toLocaleString()}`, 360, 66, { align: 'right', width: 185 })

      // KPI Cards
      let y = 110
      const cardW = 122
      const cardH = 48
      const gap = 11

      const drawKpi = (x, label, val, color = primaryColor) => {
        doc.rect(x, y, cardW, cardH).fillAndStroke('#FFFFFF', borderColor)
        doc.font('Helvetica-Bold').fontSize(7.5).fillColor(lightSlate).text(label, x + 8, y + 8, { width: cardW - 16 })
        doc.font('Helvetica-Bold').fontSize(13).fillColor(color).text(String(val), x + 8, y + 24)
      }

      drawKpi(36, 'TOTAL OPD VISITS', `${reportData.appointmentStats.totalVisits} (${reportData.appointmentStats.walkInCount} Walk-in)`)
      drawKpi(36 + cardW + gap, 'COMPLETED VISITS', reportData.appointmentStats.completed, '#059669')
      drawKpi(36 + (cardW + gap) * 2, 'ACTIVE / QUEUE', reportData.appointmentStats.pending + reportData.appointmentStats.confirmed, '#D97706')
      drawKpi(36 + (cardW + gap) * 3, 'COLLECTED REVENUE', `₹${reportData.financialStats.totalRevenue}`, '#4338CA')

      // Secondary financial KPI row
      y += 56
      doc.rect(36, y, 523, 26).fillAndStroke('#F1F5F9', borderColor)
      doc.font('Helvetica-Bold').fontSize(8).fillColor(darkSlate)
      doc.text(
        `Consultation Rev: ₹${reportData.financialStats.consultationRevenue.toFixed(2)}   |   Service & Diagnostics Rev: ₹${reportData.financialStats.serviceRevenue.toFixed(2)}   |   Pending Balance: ₹${reportData.financialStats.pendingRevenue.toFixed(2)}`,
        44,
        y + 8,
        { width: 507, align: 'center' }
      )

      // Doctor Breakdown Table
      y += 36
      doc.font('Helvetica-Bold').fontSize(11).fillColor(darkSlate).text('Doctor Performance Breakdown', 36, y)
      y += 16

      doc.rect(36, y, 523, 18).fill(primaryColor)
      doc.font('Helvetica-Bold').fontSize(8).fillColor('#FFFFFF')
      doc.text('Doctor Name', 42, y + 5, { width: 160 })
      doc.text('Speciality', 202, y + 5, { width: 130 })
      doc.text('Total', 332, y + 5, { width: 45, align: 'center' })
      doc.text('Completed', 377, y + 5, { width: 55, align: 'center' })
      doc.text('Pending', 432, y + 5, { width: 45, align: 'center' })
      doc.text('Revenue', 477, y + 5, { width: 75, align: 'right' })

      y += 18
      reportData.doctorStats.slice(0, 10).forEach((d, i) => {
        const rowH = 18
        doc.rect(36, y, 523, rowH).fillAndStroke(i % 2 === 0 ? '#FFFFFF' : '#F8FAFC', borderColor)
        doc.font('Helvetica').fontSize(8).fillColor(darkSlate)
        doc.font('Helvetica-Bold').text(`Dr. ${d.name.replace(/^Dr\.\s*/i, '')}`, 42, y + 4, { width: 160, ellipsis: true })
        doc.font('Helvetica').text(d.speciality, 202, y + 4, { width: 130, ellipsis: true })
        doc.text(String(d.totalAppointments), 332, y + 4, { width: 45, align: 'center' })
        doc.text(String(d.completedConsultations), 377, y + 4, { width: 55, align: 'center' })
        doc.text(String(d.pendingAppointments), 432, y + 4, { width: 45, align: 'center' })
        doc.font('Helvetica-Bold').text(`₹${d.revenueGenerated.toFixed(2)}`, 477, y + 4, { width: 75, align: 'right' })
        y += rowH
      })

      // Recent / Detailed Records
      y += 16
      doc.font('Helvetica-Bold').fontSize(11).fillColor(darkSlate).text('Visits & Consultations Log (Recent Sample)', 36, y)
      y += 16

      doc.rect(36, y, 523, 18).fill('#334155')
      doc.font('Helvetica-Bold').fontSize(8).fillColor('#FFFFFF')
      doc.text('Date & Type', 42, y + 5, { width: 110 })
      doc.text('Patient (ID)', 152, y + 5, { width: 125 })
      doc.text('Doctor', 277, y + 5, { width: 105 })
      doc.text('Status', 382, y + 5, { width: 60 })
      doc.text('Payment', 442, y + 5, { width: 55 })
      doc.text('Amount', 497, y + 5, { width: 55, align: 'right' })

      y += 18
      reportData.detailedRecords.slice(0, 14).forEach((r, i) => {
        const rowH = 17
        doc.rect(36, y, 523, rowH).fillAndStroke(i % 2 === 0 ? '#FFFFFF' : '#F8FAFC', borderColor)
        doc.font('Helvetica').fontSize(7.5).fillColor(darkSlate)
        doc.text(`${r.date} (${r.source})`, 42, y + 4, { width: 110, ellipsis: true })
        doc.font('Helvetica-Bold').text(`${r.patientName} (${r.patientId})`, 152, y + 4, { width: 125, ellipsis: true })
        doc.font('Helvetica').text(`Dr. ${r.doctorName.replace(/^Dr\.\s*/i, '')}`, 277, y + 4, { width: 105, ellipsis: true })
        doc.text(r.status.toUpperCase(), 382, y + 4, { width: 60, ellipsis: true })
        doc.text(r.paymentStatus.toUpperCase(), 442, y + 4, { width: 55, ellipsis: true })
        doc.text(`₹${r.amount}`, 497, y + 4, { width: 55, align: 'right' })
        y += rowH
      })

      // Footer
      doc.rect(36, 765, 523, 1).fill(borderColor)
      doc.font('Helvetica').fontSize(7.5).fillColor(lightSlate).text(
        'OPD Healthcare System • Official Administrative Audit Report • Confidential Hospital Data',
        36,
        771,
        { align: 'center', width: 523 }
      )

      doc.end()
    } catch (err) {
      reject(err)
    }
  })
}
