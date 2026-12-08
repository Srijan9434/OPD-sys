import PDFDocument from 'pdfkit'
import { amountToWordsINR } from './paymentHelper.js'

/**
 * Generates an upgraded, professional medical-grade PDF prescription stream.
 * @param {Object} appointment - Populated appointment document
 * @param {WritableStream} outputStream - Express res or file write stream
 */
export const generatePrescriptionPDF = (appointment, outputStream) => {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 36,
        info: {
          Title: `Prescription-${appointment.visitId || appointment._id}`,
          Author: 'OPD Clinical Care Management System',
          Subject: 'Medical Consultation & Prescription',
        },
      })

      doc.on('error', reject)
      doc.pipe(outputStream)
      outputStream.on('finish', resolve)

      const primaryColor = '#4F46E5' // Indigo primary
      const primaryDark = '#3730A3'
      const darkSlate = '#0F172A'
      const lightSlate = '#475569'
      const borderColor = '#CBD5E1'
      const bgCard = '#F8FAFC'
      const tableHeaderBg = '#4338CA'

      // ==========================================
      // 1. HOSPITAL BRANDING & PRESCRIPTION HEADER
      // ==========================================
      doc.rect(36, 36, 523, 62).fill(bgCard)
      doc.rect(36, 36, 6, 62).fill(primaryColor)

      doc
        .font('Helvetica-Bold')
        .fontSize(16)
        .fillColor(primaryColor)
        .text('OPD HEALTHCARE CLINICAL SYSTEM', 52, 45)

      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(lightSlate)
        .text('Multispeciality Outpatient Department & Digital Health Records', 52, 64)
        .text('Toll-Free: 1800-OPD-CARE  |  Email: consultations@opdcare.local', 52, 76)

      const rxId = `RX-${String(appointment.visitId || appointment._id).slice(-8).toUpperCase()}`
      const visitSource = (appointment.source || 'online').toUpperCase()

      doc
        .font('Helvetica-Bold')
        .fontSize(10)
        .fillColor(darkSlate)
        .text('CLINICAL PRESCRIPTION', 370, 44, { align: 'right', width: 175 })

      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(lightSlate)
        .text(`Prescription ID: ${rxId}`, 370, 58, { align: 'right', width: 175 })
        .text(`Date: ${appointment.date || new Date().toISOString().split('T')[0]}  (${visitSource})`, 370, 70, {
          align: 'right',
          width: 175,
        })
      if (appointment.visitId) {
        doc.text(`Visit ID: ${appointment.visitId}`, 370, 82, { align: 'right', width: 175 })
      }

      // ==========================================
      // 2. DOCTOR & PATIENT DEMOGRAPHICS
      // ==========================================
      const infoBoxY = 106
      const colWidth = 255

      // Doctor Details Card
      doc.rect(36, infoBoxY, colWidth, 74).fillAndStroke('#FFFFFF', borderColor)
      doc.rect(36, infoBoxY, colWidth, 18).fill(primaryColor)
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#FFFFFF').text('ATTENDING PHYSICIAN', 46, infoBoxY + 4)

      const docName = appointment.doctor?.name || 'Assigned Medical Specialist'
      const docSpec = appointment.doctor?.speciality || 'General Medicine'
      const docDegree = appointment.doctor?.degree || 'MBBS'
      const docExp = appointment.doctor?.experience || 'Registered Practitioner'

      doc
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .fillColor(darkSlate)
        .text(`Dr. ${docName.replace(/^Dr\.\s*/i, '')}`, 46, infoBoxY + 23)

      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(lightSlate)
        .text(`Speciality: ${docSpec}`, 46, infoBoxY + 36)
        .text(`Qualification: ${docDegree} (${docExp})`, 46, infoBoxY + 48)
        .text(`Doctor ID: DOC-${String(appointment.doctor?._id || '').slice(-6).toUpperCase()}`, 46, infoBoxY + 60)

      // Patient Details Card
      const patientBoxX = 304
      doc.rect(patientBoxX, infoBoxY, colWidth, 74).fillAndStroke('#FFFFFF', borderColor)
      doc.rect(patientBoxX, infoBoxY, colWidth, 18).fill(primaryColor)
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#FFFFFF').text('PATIENT PARTICULARS', patientBoxX + 10, infoBoxY + 4)

      const patName = appointment.patient?.name || 'Patient'
      const patAge = appointment.patient?.age ? `${appointment.patient.age} Yrs` : 'N/A'
      const patGender = appointment.patient?.gender || 'N/A'
      const patPhone = appointment.patient?.phone || 'N/A'
      const patId =
        appointment.patient?.patientId ||
        `PAT-${String(appointment.patient?._id || '').slice(-6).toUpperCase()}`

      doc
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .fillColor(darkSlate)
        .text(patName, patientBoxX + 10, infoBoxY + 23)

      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(lightSlate)
        .text(`Age / Gender: ${patAge} / ${patGender}`, patientBoxX + 10, infoBoxY + 36)
        .text(`Contact: ${patPhone}`, patientBoxX + 10, infoBoxY + 48)
        .text(`Patient ID: ${patId}`, patientBoxX + 10, infoBoxY + 60)

      let currentY = 188

      // ==========================================
      // 3. VITALS STRIP (SECTION A)
      // ==========================================
      const v = appointment.vitals || {}
      const hasVitals =
        v.bloodPressure ||
        v.pulseRate ||
        v.temperature ||
        v.spO2 ||
        v.weight ||
        v.height ||
        v.respiratoryRate ||
        v.bmi

      if (hasVitals) {
        doc.rect(36, currentY, 523, 34).fillAndStroke('#EFF6FF', '#BFDBFE')
        doc.font('Helvetica-Bold').fontSize(7.5).fillColor(primaryDark).text('RECORDED CLINICAL VITALS:', 44, currentY + 4)

        const vitalsList = []
        if (v.bloodPressure) vitalsList.push(`BP: ${v.bloodPressure}`)
        if (v.pulseRate) vitalsList.push(`Pulse: ${v.pulseRate} bpm`)
        if (v.temperature) vitalsList.push(`Temp: ${v.temperature}°F`)
        if (v.spO2) vitalsList.push(`SpO2: ${v.spO2}%`)
        if (v.weight) vitalsList.push(`Weight: ${v.weight} kg`)
        if (v.height) vitalsList.push(`Height: ${v.height} cm`)
        if (v.bmi) vitalsList.push(`BMI: ${v.bmi}`)
        if (v.respiratoryRate) vitalsList.push(`RR: ${v.respiratoryRate}/min`)

        doc
          .font('Helvetica-Bold')
          .fontSize(8)
          .fillColor(darkSlate)
          .text(vitalsList.join('   •   ') || 'Vitals stable', 44, currentY + 17, { width: 507 })

        currentY += 40
      }

      // ==========================================
      // 4. CLINICAL OBSERVATIONS & DIAGNOSIS (SECTION B)
      // ==========================================
      const clin = appointment.clinicalInfo || {}
      const symptoms = clin.chiefComplaints || appointment.prescription?.symptoms || appointment.reason || 'None reported'
      const symptomsDuration = clin.symptomsDuration ? ` (Duration: ${clin.symptomsDuration})` : ''
      const diagnosis = appointment.prescription?.diagnosis || 'Outpatient Clinical Evaluation'
      const clinicalNotes = appointment.prescription?.clinicalNotes || appointment.prescription?.treatment || ''
      const allergies = clin.allergies ? `Allergies: ${clin.allergies}` : ''
      const medHistory = clin.medicalHistory ? `Medical History: ${clin.medicalHistory}` : ''

      const obsBoxHeight = allergies || medHistory ? 64 : 52
      doc.rect(36, currentY, 523, obsBoxHeight).fillAndStroke(bgCard, borderColor)

      doc.font('Helvetica-Bold').fontSize(7.5).fillColor(primaryColor).text('CHIEF COMPLAINTS & DURATION:', 44, currentY + 5)
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(darkSlate)
        .text(`${symptoms}${symptomsDuration}`, 44, currentY + 15, { width: 507, height: 11, ellipsis: true })

      doc.font('Helvetica-Bold').fontSize(7.5).fillColor(primaryColor).text('PROVISIONAL / CLINICAL DIAGNOSIS:', 44, currentY + 28)
      doc
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .fillColor(darkSlate)
        .text(diagnosis, 44, currentY + 38, { width: clinicalNotes ? 260 : 507, height: 11, ellipsis: true })

      if (clinicalNotes) {
        doc.font('Helvetica-Bold').fontSize(7.5).fillColor(primaryColor).text('CLINICAL NOTES:', 320, currentY + 28)
        doc
          .font('Helvetica')
          .fontSize(8)
          .fillColor(darkSlate)
          .text(clinicalNotes, 320, currentY + 38, { width: 230, height: 11, ellipsis: true })
      }

      if (allergies || medHistory) {
        const extraInfo = [allergies, medHistory].filter(Boolean).join('  |  ')
        doc.font('Helvetica').fontSize(7.5).fillColor('#B91C1C').text(extraInfo, 44, currentY + 50, { width: 507, ellipsis: true })
      }

      currentY += obsBoxHeight + 10

      // ==========================================
      // 5. Rx - PRESCRIBED MEDICINES TABLE (SECTION C)
      // ==========================================
      doc.font('Helvetica-Bold').fontSize(11).fillColor(primaryColor).text('Rx  Prescription & Medications', 36, currentY)
      currentY += 15

      const tableWidth = 523
      const headerHeight = 18

      // Table Header
      doc.rect(36, currentY, tableWidth, headerHeight).fill(tableHeaderBg)
      doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#FFFFFF')
      doc.text('#', 42, currentY + 4, { width: 16 })
      doc.text('Medicine Name & Strength', 62, currentY + 4, { width: 160 })
      doc.text('Unit / Dosage', 226, currentY + 4, { width: 75 })
      doc.text('Frequency', 305, currentY + 4, { width: 65 })
      doc.text('Duration', 374, currentY + 4, { width: 50 })
      doc.text('Food & Instructions', 428, currentY + 4, { width: 125 })

      currentY += headerHeight

      const medicines =
        Array.isArray(appointment.prescription?.medicines) && appointment.prescription.medicines.length > 0
          ? appointment.prescription.medicines
          : [
              {
                name: 'As advised in consultation notes',
                strength: '',
                dosage: 'Standard',
                unit: 'Tablet',
                frequency: '1-0-1',
                duration: '5 Days',
                foodTiming: 'After food',
                instructions: 'Take with warm water',
              },
            ]

      medicines.forEach((med, idx) => {
        const isEven = idx % 2 === 0
        const rowHeight = 20
        doc.rect(36, currentY, tableWidth, rowHeight).fillAndStroke(isEven ? '#FFFFFF' : '#F1F5F9', borderColor)

        doc.font('Helvetica').fontSize(7.5).fillColor(darkSlate)
        doc.text(String(idx + 1), 42, currentY + 5, { width: 16 })

        const medTitle = med.strength ? `${med.name} (${med.strength})` : med.name
        doc.font('Helvetica-Bold').text(medTitle || 'Prescribed Drug', 62, currentY + 5, { width: 160, ellipsis: true })

        doc.font('Helvetica').text(`${med.dosage || '1'} ${med.unit || ''}`.trim(), 226, currentY + 5, { width: 75, ellipsis: true })
        doc.text(med.frequency || '-', 305, currentY + 5, { width: 65, ellipsis: true })
        doc.text(med.duration || '-', 374, currentY + 5, { width: 50, ellipsis: true })

        const instruct = [med.foodTiming, med.instructions].filter(Boolean).join(' • ') || 'After meals'
        doc.text(instruct, 428, currentY + 5, { width: 125, ellipsis: true })

        currentY += rowHeight
      })

      // ==========================================
      // 6. INVESTIGATIONS & DIAGNOSTIC TESTS (CATEGORIZED)
      // ==========================================
      currentY += 10
      const investigations = Array.isArray(appointment.prescription?.investigations)
        ? appointment.prescription.investigations.filter((inv) => inv && inv.testName)
        : []

      if (investigations.length > 0) {
        doc.font('Helvetica-Bold').fontSize(10).fillColor(primaryColor).text('Recommended Investigations & Diagnostic Tests', 36, currentY)
        currentY += 14

        doc.rect(36, currentY, tableWidth, 18).fill('#0284C7')
        doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#FFFFFF')
        doc.text('#', 42, currentY + 4, { width: 16 })
        doc.text('Category', 62, currentY + 4, { width: 70 })
        doc.text('Investigation / Test', 136, currentY + 4, { width: 130 })
        doc.text('Body Part / View Spec', 270, currentY + 4, { width: 120 })
        doc.text('Special Instructions', 394, currentY + 4, { width: 160 })

        currentY += 18
        investigations.forEach((inv, i) => {
          const rowH = 18
          doc.rect(36, currentY, tableWidth, rowH).fillAndStroke(i % 2 === 0 ? '#FFFFFF' : '#F0F9FF', borderColor)
          doc.font('Helvetica').fontSize(7.5).fillColor(darkSlate)
          doc.text(String(i + 1), 42, currentY + 4, { width: 16 })
          doc.font('Helvetica-Bold').fillColor('#0369A1').text(inv.category || 'Other', 62, currentY + 4, { width: 70, ellipsis: true })
          doc.font('Helvetica-Bold').fillColor(darkSlate).text(inv.testName, 136, currentY + 4, { width: 130, ellipsis: true })

          const spec = [inv.bodyPartOrDetails, inv.viewSpecification].filter(Boolean).join(' - ') || 'Routine'
          doc.font('Helvetica').text(spec, 270, currentY + 4, { width: 120, ellipsis: true })
          doc.text(inv.instructions || 'Standard clinical protocol', 394, currentY + 4, { width: 160, ellipsis: true })
          currentY += rowH
        })
        currentY += 6
      }

      // ==========================================
      // 7. ADVICE, NOTES & DIETARY GUIDELINES
      // ==========================================
      currentY = Math.max(currentY + 4, 600)
      doc.rect(36, currentY, 523, 44).fillAndStroke(bgCard, borderColor)
      doc.font('Helvetica-Bold').fontSize(7.5).fillColor(primaryColor).text("PHYSICIAN'S ADVICE & SPECIAL INSTRUCTIONS:", 44, currentY + 5)

      const adviceText =
        appointment.prescription?.advice ||
        appointment.prescription?.notes ||
        'Maintain hydration, adequate rest, and take prescribed medications as instructed.'
      doc.font('Helvetica').fontSize(8).fillColor(darkSlate).text(adviceText, 44, currentY + 16, { width: 507, height: 24, ellipsis: true })

      // ==========================================
      // 8. FOLLOW-UP & DIGITAL SIGNATURE
      // ==========================================
      currentY += 50
      // Follow-up Box
      doc.rect(36, currentY, 250, 44).fillAndStroke('#EFF6FF', '#BFDBFE')
      doc.font('Helvetica-Bold').fontSize(7.5).fillColor(primaryColor).text('RECOMMENDED FOLLOW-UP SCHEDULE:', 44, currentY + 6)
      const followUp = appointment.prescription?.followUpDate || 'As needed / within 7 days'
      doc.font('Helvetica-Bold').fontSize(9).fillColor(darkSlate).text(followUp, 44, currentY + 20)

      // Signature Box
      const sigX = 309
      doc.rect(sigX, currentY, 250, 44).fillAndStroke('#FFFFFF', borderColor)
      doc.font('Helvetica-Bold').fontSize(7.5).fillColor(primaryColor).text('DIGITALLY SIGNED & AUTHORIZED', sigX + 12, currentY + 6)
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor(darkSlate).text(`Dr. ${docName.replace(/^Dr\.\s*/i, '')}`, sigX + 12, currentY + 18)
      doc.font('Helvetica').fontSize(7).fillColor(lightSlate).text('OPD Healthcare Council Registry Verified', sigX + 12, currentY + 30)

      // ==========================================
      // 9. LEGAL DISCLAIMER FOOTER
      // ==========================================
      doc.rect(36, 765, 523, 1).fill(borderColor)
      doc.font('Helvetica').fontSize(7).fillColor(lightSlate).text(
        'Electronically authorized prescription issued via Online OPD System. In acute medical emergency, contact your nearest emergency center immediately.',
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

/**
 * Generates an itemized GST-compliant OPD payment receipt / bill invoice PDF.
 * Supports both multi-item Bill documents and standard appointments.
 * @param {Object} data - Appointment or Bill document (or { appointment, bill })
 * @param {WritableStream} outputStream - Express res or file write stream
 */
export const generateReceiptPDF = (data, outputStream) => {
  return new Promise((resolve, reject) => {
    try {
      // Determine if data is a Bill or an Appointment
      let bill = null
      let appointment = null

      if (data.items && Array.isArray(data.items)) {
        // Direct Bill model
        bill = data
        appointment = data.appointment || {}
      } else if (data.bill && typeof data.bill === 'object' && data.bill.items) {
        // Appointment with populated Bill
        bill = data.bill
        appointment = data
      } else {
        // Standard Appointment
        appointment = data
      }

      const doc = new PDFDocument({
        size: 'A4',
        margin: 36,
        info: {
          Title: `Billing-Receipt-${bill?.invoiceNumber || appointment?._id || 'OPD'}`,
          Author: 'OPD Clinical Care Management System',
          Subject: 'Medical Consultation Bill and Payment Receipt',
        },
      })

      doc.on('error', reject)
      doc.pipe(outputStream)
      outputStream.on('finish', resolve)

      const primaryColor = '#059669' // Emerald Green for Billing & Finance
      const darkSlate = '#0F172A'
      const lightSlate = '#475569'
      const borderColor = '#CBD5E1'
      const bgCard = '#F8FAFC'

      // ==========================================
      // 1. HOSPITAL & BILLING HEADER
      // ==========================================
      doc.rect(36, 36, 523, 72).fill(bgCard)
      doc.rect(36, 36, 6, 72).fill(primaryColor)

      doc
        .font('Helvetica-Bold')
        .fontSize(16)
        .fillColor(primaryColor)
        .text('OPD HEALTHCARE & DIAGNOSTIC CLINIC', 52, 45)

      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor(lightSlate)
        .text('Medical Campus, Healthcare Avenue, Sector 4, New Delhi', 52, 65)
        .text('Phone: +91 1800-OPD-CARE  |  Email: billing@opdcare.local', 52, 78)
        .text('GSTIN: 07AAAAA0000A1Z5 (Demo Healthcare Tax Registry)', 52, 91)

      // Receipt Box on Right
      doc
        .font('Helvetica-Bold')
        .fontSize(11)
        .fillColor(darkSlate)
        .text('PAYMENT RECEIPT / BILL', 380, 45, { align: 'right', width: 165 })

      const invNo =
        bill?.invoiceNumber ||
        appointment?.payment?.invoiceNumber ||
        `INV-${String(appointment?._id || 'OPD').slice(-8).toUpperCase()}`

      const paymentId =
        bill?.paymentId ||
        appointment?.payment?.paymentId ||
        `PAY-OPD-${String(appointment?._id || 'OPD').slice(-6).toUpperCase()}`

      const invoiceDate = bill?.createdAt
        ? new Date(bill.createdAt).toISOString().split('T')[0]
        : appointment?.payment?.paidAt
        ? new Date(appointment.payment.paidAt).toISOString().split('T')[0]
        : appointment?.date || new Date().toISOString().split('T')[0]

      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor(lightSlate)
        .text(`Invoice No: ${invNo}`, 380, 62, { align: 'right', width: 165 })
        .text(`Date: ${invoiceDate}`, 380, 75, { align: 'right', width: 165 })
        .text(`Payment ID: ${paymentId}`, 380, 88, { align: 'right', width: 165 })

      // Notice Banner
      doc.rect(36, 114, 523, 18).fill('#FEF3C7')
      doc
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .fillColor('#92400E')
        .text('OFFICIAL OPD HEALTHCARE RECEIPT / CLINICAL INVOICE', 46, 119, {
          align: 'center',
          width: 503,
        })

      // ==========================================
      // 2. PATIENT & DOCTOR BILLING PARTICULARS
      // ==========================================
      const infoBoxY = 138
      const colWidth = 255

      // Patient Card
      const patient = bill?.patient || appointment?.patient || {}
      doc.rect(36, infoBoxY, colWidth, 75).fillAndStroke('#FFFFFF', borderColor)
      doc.rect(36, infoBoxY, colWidth, 18).fill(primaryColor)
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#FFFFFF').text('BILLED TO (PATIENT)', 46, infoBoxY + 4)

      const patName = patient.name || 'Patient'
      const patId = patient.patientId || `PAT-${String(patient._id || '').slice(-6).toUpperCase()}`
      const patPhone = patient.phone || 'N/A'
      const patEmail = patient.email || 'N/A'

      doc
        .font('Helvetica-Bold')
        .fontSize(10)
        .fillColor(darkSlate)
        .text(patName, 46, infoBoxY + 24)

      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(lightSlate)
        .text(`Patient ID: ${patId}`, 46, infoBoxY + 38)
        .text(`Contact: ${patPhone}`, 46, infoBoxY + 50)
        .text(`Email: ${patEmail}`, 46, infoBoxY + 62)

      // Doctor Card
      const doctor = bill?.doctor || appointment?.doctor || {}
      const providerBoxX = 304
      doc.rect(providerBoxX, infoBoxY, colWidth, 75).fillAndStroke('#FFFFFF', borderColor)
      doc.rect(providerBoxX, infoBoxY, colWidth, 18).fill(primaryColor)
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#FFFFFF').text('ATTENDING CONSULTANT & CLINIC', providerBoxX + 10, infoBoxY + 4)

      const docName = doctor.name || 'Medical Specialist'
      const docSpec = doctor.speciality || 'General OPD'
      const visitDate = appointment?.date || invoiceDate
      const visitSlot = appointment?.slot || 'Consultation'
      const visitSource = (bill?.source || appointment?.source || 'walk-in').toUpperCase()

      doc
        .font('Helvetica-Bold')
        .fontSize(10)
        .fillColor(darkSlate)
        .text(`Dr. ${docName.replace(/^Dr\.\s*/i, '')}`, providerBoxX + 10, infoBoxY + 24)

      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(lightSlate)
        .text(`Speciality: ${docSpec}`, providerBoxX + 10, infoBoxY + 38)
        .text(`Visit Details: ${visitDate} (${visitSource})`, providerBoxX + 10, infoBoxY + 50)
        .text(`Payment Mode: ${(bill?.paymentMethod || appointment?.payment?.mode || 'cash').toUpperCase()}`, providerBoxX + 10, infoBoxY + 62)

      // ==========================================
      // 3. BILLING ITEMS TABLE
      // ==========================================
      let currentY = 224
      const tableWidth = 523
      const headerH = 20

      doc.rect(36, currentY, tableWidth, headerH).fill(primaryColor)
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#FFFFFF')
      doc.text('#', 44, currentY + 5, { width: 20 })
      doc.text('Service Description & Category', 68, currentY + 5, { width: 230 })
      doc.text('Type', 302, currentY + 5, { width: 75 })
      doc.text('Qty', 382, currentY + 5, { width: 30, align: 'center' })
      doc.text('Rate (INR)', 417, currentY + 5, { width: 65, align: 'right' })
      doc.text('Amount (INR)', 487, currentY + 5, { width: 62, align: 'right' })

      currentY += headerH

      // Determine items list
      let itemsList = []
      if (bill && Array.isArray(bill.items) && bill.items.length > 0) {
        itemsList = bill.items
      } else {
        const consultFee = appointment?.payment?.amount || appointment?.doctor?.fee || 500
        itemsList = [
          {
            itemType: 'consultation',
            name: `Outpatient Consultation — ${docSpec}`,
            category: 'Consultation',
            quantity: 1,
            unitPrice: consultFee,
            totalPrice: consultFee,
          },
        ]
      }

      itemsList.forEach((item, index) => {
        const rowHeight = 22
        const isEven = index % 2 === 0
        doc.rect(36, currentY, tableWidth, rowHeight).fillAndStroke(isEven ? '#FFFFFF' : '#F8FAFC', borderColor)
        doc.font('Helvetica').fontSize(8.5).fillColor(darkSlate)
        doc.text(String(index + 1), 44, currentY + 6, { width: 20 })
        doc.font('Helvetica-Bold').text(item.name || 'Service Charge', 68, currentY + 6, { width: 230, ellipsis: true })
        doc.font('Helvetica').text((item.category || item.itemType || 'General').toUpperCase(), 302, currentY + 6, { width: 75, ellipsis: true })
        doc.text(String(item.quantity || 1), 382, currentY + 6, { width: 30, align: 'center' })
        doc.text(`₹${(Number(item.unitPrice) || 0).toFixed(2)}`, 417, currentY + 6, { width: 65, align: 'right' })
        doc.font('Helvetica-Bold').text(`₹${(Number(item.totalPrice) || 0).toFixed(2)}`, 487, currentY + 6, { width: 62, align: 'right' })
        currentY += rowHeight
      })

      // ==========================================
      // 4. TAX & PAYMENT SUMMARY CALCULATION
      // ==========================================
      currentY += 10
      const summaryBoxX = 280
      const summaryBoxW = 279

      const subtotal = bill ? bill.subtotal : appointment?.payment?.taxDetails?.subtotal || appointment?.payment?.amount || 500
      const discount = bill ? bill.discount?.amount || 0 : appointment?.payment?.taxDetails?.discount || 0
      const gstRate = bill ? bill.taxDetails?.gstRate || 0 : appointment?.payment?.taxDetails?.gstRate || 0
      const cgst = bill ? bill.taxDetails?.cgst || 0 : appointment?.payment?.taxDetails?.cgst || 0
      const sgst = bill ? bill.taxDetails?.sgst || 0 : appointment?.payment?.taxDetails?.sgst || 0
      const finalAmount = bill ? bill.finalAmount : appointment?.payment?.taxDetails?.finalAmount || subtotal
      const amountPaid = bill ? bill.amountPaid : appointment?.payment?.status === 'paid' ? finalAmount : 0
      const balanceDue = bill ? bill.balanceDue : Math.max(finalAmount - amountPaid, 0)
      const paymentStatus = (bill ? bill.paymentStatus : appointment?.payment?.status || 'paid').toUpperCase()

      // Left Box: Payment Details & Status
      doc.rect(36, currentY, 235, 128).fillAndStroke(bgCard, borderColor)
      doc.font('Helvetica-Bold').fontSize(8).fillColor(primaryColor).text('PAYMENT DETAILS & VERIFICATION:', 46, currentY + 8)

      doc.font('Helvetica').fontSize(8).fillColor(darkSlate)
      doc.text(`Payment Status: `, 46, currentY + 22, { continued: true })
      const statusColor = paymentStatus === 'PAID' ? '#059669' : paymentStatus === 'PARTIALLY-PAID' ? '#D97706' : '#DC2626'
      doc.font('Helvetica-Bold').fillColor(statusColor).text(paymentStatus)

      doc.font('Helvetica').fontSize(8).fillColor(darkSlate)
      doc.text(`Payment Method: ${(bill?.paymentMethod || appointment?.payment?.mode || 'Cash').toUpperCase()}`, 46, currentY + 36)
      doc.text(`Unique Payment ID: ${paymentId}`, 46, currentY + 50)
      if (bill?.visitId) {
        doc.text(`Visit ID: ${bill.visitId}`, 46, currentY + 64)
      }
      doc.text(`Amount in Words:`, 46, currentY + 78)
      doc.font('Helvetica-Bold').fontSize(8).fillColor(darkSlate).text(amountToWordsINR(amountPaid || finalAmount), 46, currentY + 90, { width: 215 })

      // Right Box: Tax & Balance Breakdown
      doc.rect(summaryBoxX, currentY, summaryBoxW, 128).fillAndStroke('#FFFFFF', borderColor)

      const lineH = 16
      let calcY = currentY + 8

      const printSummaryLine = (label, val, isBold = false, color = darkSlate) => {
        doc.font(isBold ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5).fillColor(color)
        doc.text(label, summaryBoxX + 12, calcY)
        doc.text(val, summaryBoxX + 160, calcY, { width: 105, align: 'right' })
        calcY += lineH
      }

      printSummaryLine('Subtotal:', `₹${(Number(subtotal) || 0).toFixed(2)}`)
      printSummaryLine('Discount:', `₹${(Number(discount) || 0).toFixed(2)}`)
      if (gstRate === 0) {
        printSummaryLine('GST (Healthcare Exempt):', '₹0.00 (0%)', false, lightSlate)
      } else {
        printSummaryLine(`CGST (${gstRate / 2}%):`, `₹${(Number(cgst) || 0).toFixed(2)}`)
        printSummaryLine(`SGST (${gstRate / 2}%):`, `₹${(Number(sgst) || 0).toFixed(2)}`)
      }

      // Divider line
      doc.rect(summaryBoxX + 10, calcY - 2, summaryBoxW - 20, 1).fill(borderColor)
      calcY += 4

      printSummaryLine('Final Payable Amount:', `₹${(Number(finalAmount) || 0).toFixed(2)}`, true, primaryColor)
      printSummaryLine('Amount Paid:', `₹${(Number(amountPaid) || 0).toFixed(2)}`, true, '#047857')

      if (balanceDue > 0) {
        printSummaryLine('Balance Due:', `₹${(Number(balanceDue) || 0).toFixed(2)}`, true, '#DC2626')
      }

      // ==========================================
      // 5. SIGNATURE & THANK YOU MESSAGE
      // ==========================================
      const bottomY = currentY + 140

      doc.rect(36, bottomY, 320, 48).fillAndStroke('#ECFDF5', '#A7F3D0')
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#065F46').text('WISHING YOU A SPEEDY RECOVERY', 46, bottomY + 8)
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor('#047857')
        .text('Thank you for choosing OPD Healthcare Services. Please preserve this receipt for your records.', 46, bottomY + 22, { width: 300 })

      doc.rect(370, bottomY, 189, 48).fillAndStroke('#FFFFFF', borderColor)
      doc.font('Helvetica-Bold').fontSize(8).fillColor(primaryColor).text('ACCOUNTS & BILLING DIVISION', 380, bottomY + 8)
      doc.font('Helvetica').fontSize(8).fillColor(darkSlate).text('Authorized Digital Cashier Stamp', 380, bottomY + 20)
      doc.font('Helvetica').fontSize(7.5).fillColor(lightSlate).text('Payment Verified Successfully', 380, bottomY + 32)

      // Footer
      doc.rect(36, 765, 523, 1).fill(borderColor)
      doc.font('Helvetica').fontSize(7).fillColor(lightSlate).text(
        'OPD Healthcare Management System • Computer Generated Payment Invoice • For Billing Inquiries: billing@opdcare.local',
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

// Alias generateBillPDF to generateReceiptPDF
export const generateBillPDF = generateReceiptPDF
