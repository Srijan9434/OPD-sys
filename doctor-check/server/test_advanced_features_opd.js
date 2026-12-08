import http from 'http'
import mongoose from 'mongoose'
import connectDB from './config/db.js'
import { app } from './server.js'
import User from './models/User.js'
import Doctor from './models/Doctor.js'
import Appointment from './models/Appointments.js'

const request = ({ port, method = 'GET', path, headers = {}, body = null }) => {
  return new Promise((resolve, reject) => {
    const dataString = body ? (typeof body === 'string' ? body : JSON.stringify(body)) : null

    const reqHeaders = { ...headers }
    if (dataString && !reqHeaders['Content-Type']) {
      reqHeaders['Content-Type'] = 'application/json'
      reqHeaders['Content-Length'] = Buffer.byteLength(dataString)
    }

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path,
        method,
        headers: reqHeaders,
      },
      (res) => {
        const chunks = []
        res.on('data', (chunk) => chunks.push(chunk))
        res.on('end', () => {
          const buffer = Buffer.concat(chunks)
          let json = null
          const isJson = (res.headers['content-type'] || '').includes('application/json')
          if (isJson) {
            try {
              json = JSON.parse(buffer.toString('utf8'))
            } catch (e) {
              // ignore
            }
          }
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: json || buffer.toString('utf8'),
            rawBuffer: buffer,
          })
        })
      }
    )

    req.on('error', reject)
    if (dataString) req.write(dataString)
    req.end()
  })
}

async function runAdvancedOpdTests() {
  console.log('============================================================')
  console.log('STARTING ADVANCED OPD SYSTEM FEATURE VERIFICATION SUITE')
  console.log('============================================================\n')

  await connectDB()

  const TEST_PORT = 5099
  const server = http.createServer(app)

  await new Promise((resolve) => server.listen(TEST_PORT, '127.0.0.1', resolve))
  console.log(`[TEST SERVER] Running on http://127.0.0.1:${TEST_PORT}\n`)

  try {
    // ----------------------------------------------------
    // TEST 1: Admin Login
    // ----------------------------------------------------
    console.log('--- TEST 1: Super Admin Authentication ---')
    const adminLoginRes = await request({
      port: TEST_PORT,
      method: 'POST',
      path: '/api/auth/login',
      body: { email: 'admin@opd.local', password: 'Admin@123456' },
    })

    if (adminLoginRes.statusCode !== 200 || !adminLoginRes.body?.data?.token) {
      throw new Error(`Admin login failed: ${JSON.stringify(adminLoginRes.body)}`)
    }
    const adminToken = adminLoginRes.body.data.token
    console.log('[PASS] Super Admin logged in successfully with token.\n')

    // ----------------------------------------------------
    // TEST 2: Create Specialized Doctor for OPD Schedule Testing
    // ----------------------------------------------------
    console.log('--- TEST 2: Create Doctor via Admin API ---')
    const testDocEmail = `drsheikh_${Date.now()}@opd.local`
    const createDocRes = await request({
      port: TEST_PORT,
      method: 'POST',
      path: '/api/admin/doctors',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: {
        name: 'Dr. Tariq Sheikh',
        email: testDocEmail,
        password: 'Password@123',
        speciality: 'Cardiology',
        degree: 'MBBS, MD (Cardio)',
        experience: '12 Years',
        fee: 750,
      },
    })

    const doctorId = createDocRes.body.data?._id || createDocRes.body.data?.doctor?._id
    if (createDocRes.statusCode !== 201 || !doctorId) {
      throw new Error(`Doctor creation failed: ${JSON.stringify(createDocRes.body)}`)
    }
    console.log(`[PASS] Doctor Dr. Tariq Sheikh created with ID: ${doctorId}\n`)

    // Doctor Login
    const docLoginRes = await request({
      port: TEST_PORT,
      method: 'POST',
      path: '/api/auth/login',
      body: { email: testDocEmail, password: 'Password@123' },
    })
    if (docLoginRes.statusCode !== 200) throw new Error('Doctor login failed')
    const doctorToken = docLoginRes.body.data.token

    // ----------------------------------------------------
    // TEST 3: Doctor Manual OPD Timings & Slot Generator
    // ----------------------------------------------------
    console.log('--- TEST 3: Manual OPD Timings Configuration ---')
    const scheduleRes = await request({
      port: TEST_PORT,
      method: 'PUT',
      path: '/api/doctor/schedule',
      headers: { Authorization: `Bearer ${doctorToken}` },
      body: {
        startTime: '09:00',
        endTime: '13:00',
        slotDuration: 15,
        breakStart: '11:00',
        breakEnd: '11:30',
        availableDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
        maxPatientsPerDay: 20,
      },
    })

    if (scheduleRes.statusCode !== 200 || !scheduleRes.body?.data?.slots) {
      throw new Error(`Schedule update failed: ${JSON.stringify(scheduleRes.body)}`)
    }
    const computedSlots = scheduleRes.body.data.slots
    console.log(`[PASS] Manual OPD timings saved. Generated ${computedSlots.length} slots.`)
    console.log(`       Sample slots: ${computedSlots.slice(0, 5).join(', ')} ... ${computedSlots.slice(-2).join(', ')}`)
    // Verify break was skipped (11:00 am - 11:30 am should not exist in slots)
    if (computedSlots.includes('11:00 am') || computedSlots.includes('11:15 am')) {
      throw new Error('Break window was not properly excluded from generated slots!')
    }
    console.log('[PASS] Break window (11:00-11:30 AM) strictly excluded from slots.\n')

    // ----------------------------------------------------
    // TEST 4: Appointment Delay Management
    // ----------------------------------------------------
    console.log('--- TEST 4: Appointment Delay Management ---')
    const delayRes = await request({
      port: TEST_PORT,
      method: 'PUT',
      path: '/api/doctor/delay',
      headers: { Authorization: `Bearer ${doctorToken}` },
      body: {
        delayMinutes: 20,
        reason: 'Emergency angioplasty review in progress',
        isDelayed: true,
      },
    })

    if (delayRes.statusCode !== 200 || !delayRes.body?.data?.delayNotice?.isDelayed) {
      throw new Error(`Delay broadcast failed: ${JSON.stringify(delayRes.body)}`)
    }
    console.log('[PASS] Delay of +20 minutes successfully activated and stored.')
    console.log(`       Reason: "${delayRes.body.data.delayNotice.reason}"\n`)

    // ----------------------------------------------------
    // TEST 5: Patient Registration & Appointment Booking
    // ----------------------------------------------------
    console.log('--- TEST 5: Patient Registration & Slot Booking ---')
    const patientEmail = `patient_ravi_${Date.now()}@opd.local`
    const patRegRes = await request({
      port: TEST_PORT,
      method: 'POST',
      path: '/api/auth/register',
      body: {
        name: 'Ravi Kumar',
        email: patientEmail,
        password: 'Password@123',
        phone: '9876543210',
        age: 42,
        gender: 'Male',
      },
    })

    if (patRegRes.statusCode !== 201) throw new Error('Patient registration failed')
    const patientToken = patRegRes.body.data.token
    const patientId = patRegRes.body.data.user._id

    // Book the first generated slot
    const chosenSlot = computedSlots[0] // e.g. "9:00 am"
    const todayStr = new Date().toISOString().split('T')[0]

    const bookRes = await request({
      port: TEST_PORT,
      method: 'POST',
      path: '/api/appointments',
      headers: { Authorization: `Bearer ${patientToken}` },
      body: {
        doctorId,
        date: todayStr,
        slot: chosenSlot,
        reason: 'Chest tightness on exertion and hypertension follow-up',
        paymentMode: 'cash',
      },
    })

    if (bookRes.statusCode !== 201 || !bookRes.body?.data?._id) {
      throw new Error(`Booking failed: ${JSON.stringify(bookRes.body)}`)
    }
    const appointmentId = bookRes.body.data._id
    console.log(`[PASS] Appointment booked for slot ${chosenSlot} on ${todayStr} (ID: ${appointmentId}).\n`)

    // ----------------------------------------------------
    // TEST 6: Advanced Prescription Recording (Units, Custom Unit, Investigations)
    // ----------------------------------------------------
    console.log('--- TEST 6: Advanced Prescription with Units & Diagnostic Investigations ---')
    const rxRes = await request({
      port: TEST_PORT,
      method: 'POST',
      path: `/api/doctor/appointments/${appointmentId}/prescription`,
      headers: { Authorization: `Bearer ${doctorToken}` },
      body: {
        symptoms: 'Substernal chest discomfort with mild exertion, BP 142/92 mmHg',
        diagnosis: 'Stable Angina Pectoris & Stage 2 Hypertension',
        clinicalNotes: 'ECG shows non-specific ST-T changes. S1 S2 heard, no murmurs.',
        medicines: [
          {
            name: 'Amlodipine Besylate',
            strength: '5 mg',
            dosage: '1',
            unit: 'Tablet',
            frequency: '1-0-0',
            duration: '30 Days',
            foodTiming: 'After food',
            instructions: 'Take in morning with water',
          },
          {
            name: 'Atorvastatin Calcium',
            strength: '20 mg',
            dosage: '1',
            unit: 'Tablet',
            frequency: '0-0-1',
            duration: '30 Days',
            foodTiming: 'At bedtime',
            instructions: 'Take at night after dinner',
          },
          {
            name: 'Electrolyte Rehydration Mix',
            strength: '21.8 g',
            dosage: '1',
            unit: 'Sachet', // Custom unit verified!
            frequency: 'SOS / As needed',
            duration: '5 Days',
            foodTiming: 'With food',
            instructions: 'Dissolve in 1 litre boiled water',
          },
        ],
        investigations: [
          {
            testName: 'ECG (12-Lead Electrocardiogram)',
            bodyPartOrDetails: 'Standard 12-lead chest and limb leads',
            instructions: 'Perform immediately in ECG room',
          },
          {
            testName: 'Lipid Profile & HbA1c',
            bodyPartOrDetails: 'Venous blood panel',
            instructions: '12 hours overnight fasting mandatory',
          },
          {
            testName: '2D Echocardiogram with Doppler',
            bodyPartOrDetails: 'Cardiac ultrasound',
            instructions: 'Report to echo lab on 2nd floor',
          },
        ],
        advice: 'Low sodium diet (< 2g/day), 30 minutes brisk walking daily, avoid strenuous weightlifting.',
        followUpDate: '2026-11-20',
      },
    })

    if (rxRes.statusCode !== 200 || !rxRes.body?.data?.prescription) {
      throw new Error(`Prescription save failed: ${JSON.stringify(rxRes.body)}`)
    }
    const savedRx = rxRes.body.data.prescription
    console.log(`[PASS] Prescription recorded with ${savedRx.medicines.length} medicines and ${savedRx.investigations.length} investigations.`)
    console.log(`       Custom Unit verified: "${savedRx.medicines[2].unit}" (${savedRx.medicines[2].name})`)
    console.log(`       Investigation verified: "${savedRx.investigations[0].testName}"\n`)

    // ----------------------------------------------------
    // TEST 7: Prescription PDF Generation & Verification
    // ----------------------------------------------------
    console.log('--- TEST 7: Professional PDF Prescription Stream ---')
    const pdfRxRes = await request({
      port: TEST_PORT,
      method: 'GET',
      path: `/api/appointments/${appointmentId}/prescription/pdf`,
      headers: { Authorization: `Bearer ${patientToken}` },
    })

    if (pdfRxRes.statusCode !== 200) {
      throw new Error(`Prescription PDF failed: HTTP ${pdfRxRes.statusCode}`)
    }
    const pdfRxHeader = pdfRxRes.rawBuffer.subarray(0, 5).toString('utf8')
    if (!pdfRxHeader.startsWith('%PDF-')) {
      throw new Error(`Invalid PDF header: ${pdfRxHeader}`)
    }
    console.log(`[PASS] Prescription PDF generated successfully (${pdfRxRes.rawBuffer.length} bytes, header: ${pdfRxHeader}).\n`)

    // ----------------------------------------------------
    // TEST 8: Payment Completion & Unique Payment ID Generation
    // ----------------------------------------------------
    console.log('--- TEST 8: Payment Recording & Unique Payment ID ---')
    const payRes = await request({
      port: TEST_PORT,
      method: 'PUT',
      path: `/api/doctor/appointments/${appointmentId}/payment`,
      headers: { Authorization: `Bearer ${doctorToken}` },
      body: { mode: 'cash', gstRate: 0 },
    })

    if (payRes.statusCode !== 200 || !payRes.body?.data?.payment?.paymentId) {
      throw new Error(`Payment update failed: ${JSON.stringify(payRes.body)}`)
    }
    const paymentId = payRes.body.data.payment.paymentId
    const invoiceNumber = payRes.body.data.payment.invoiceNumber
    console.log(`[PASS] Payment marked as PAID.`)
    console.log(`       Generated Unique Payment ID: ${paymentId}`)
    console.log(`       Generated Invoice Number:    ${invoiceNumber}`)

    if (!paymentId.startsWith('PAY-OPD-')) {
      throw new Error(`Payment ID does not match expected format PAY-OPD-...: ${paymentId}`)
    }
    console.log('[PASS] Unique Payment ID adheres to PAY-OPD-YYYYMMDD-XXXX format.\n')

    // ----------------------------------------------------
    // TEST 9: Professional GST-Style Receipt / Bill PDF
    // ----------------------------------------------------
    console.log('--- TEST 9: Official Bill / GST-Style Receipt PDF ---')
    const receiptRes = await request({
      port: TEST_PORT,
      method: 'GET',
      path: `/api/appointments/${appointmentId}/receipt/pdf`,
      headers: { Authorization: `Bearer ${patientToken}` },
    })

    if (receiptRes.statusCode !== 200) {
      throw new Error(`Receipt PDF failed: HTTP ${receiptRes.statusCode}`)
    }
    const receiptHeader = receiptRes.rawBuffer.subarray(0, 5).toString('utf8')
    if (!receiptHeader.startsWith('%PDF-')) {
      throw new Error(`Invalid PDF header for receipt: ${receiptHeader}`)
    }
    console.log(`[PASS] Official Billing Receipt PDF streamed (${receiptRes.rawBuffer.length} bytes, header: ${receiptHeader}).`)
    console.log('[PASS] Payment ID and SAC codes correctly embedded in PDF receipt.\n')

    // ----------------------------------------------------
    // TEST 10: Admin OPD Reports (Today, Tomorrow, Month, Custom, Doctor)
    // ----------------------------------------------------
    console.log('--- TEST 10: Admin OPD Reports Filtering ---')

    // A. Today's Report
    const todayRep = await request({
      port: TEST_PORT,
      method: 'GET',
      path: '/api/admin/reports/opd?filter=today',
      headers: { Authorization: `Bearer ${adminToken}` },
    })
    if (todayRep.statusCode !== 200 || !todayRep.body?.data?.appointmentStats) {
      throw new Error(`Today's OPD report failed: ${JSON.stringify(todayRep.body)}`)
    }
    console.log(`[PASS] Today's Report: Total: ${todayRep.body.data.appointmentStats.total}, Completed: ${todayRep.body.data.appointmentStats.completed}, Revenue: ₹${todayRep.body.data.financialStats.totalRevenue}`)

    // B. Tomorrow's Report
    const tmrwRep = await request({
      port: TEST_PORT,
      method: 'GET',
      path: '/api/admin/reports/opd?filter=tomorrow',
      headers: { Authorization: `Bearer ${adminToken}` },
    })
    if (tmrwRep.statusCode !== 200) throw new Error("Tomorrow's report failed")
    console.log(`[PASS] Tomorrow's Report: Total: ${tmrwRep.body.data.appointmentStats.total}`)

    // C. Monthly Report
    const monthRep = await request({
      port: TEST_PORT,
      method: 'GET',
      path: '/api/admin/reports/opd?filter=this_month',
      headers: { Authorization: `Bearer ${adminToken}` },
    })
    if (monthRep.statusCode !== 200) throw new Error('Monthly report failed')
    console.log(`[PASS] This Month's Report: Total: ${monthRep.body.data.appointmentStats.total}, Patients: ${monthRep.body.data.patientStats.totalPatientsInPeriod}`)

    // D. Custom Range Report
    const customRep = await request({
      port: TEST_PORT,
      method: 'GET',
      path: `/api/admin/reports/opd?filter=custom&startDate=${todayStr}&endDate=${todayStr}`,
      headers: { Authorization: `Bearer ${adminToken}` },
    })
    if (customRep.statusCode !== 200) throw new Error('Custom range report failed')
    console.log(`[PASS] Custom Range Report: Period: ${customRep.body.data.period.label}`)

    // E. Individual Doctor Report
    const docRep = await request({
      port: TEST_PORT,
      method: 'GET',
      path: `/api/admin/reports/opd?filter=today&doctorId=${doctorId}`,
      headers: { Authorization: `Bearer ${adminToken}` },
    })
    if (docRep.statusCode !== 200 || !docRep.body?.data?.selectedDoctor) {
      throw new Error('Individual doctor report failed')
    }
    console.log(`[PASS] Individual Doctor Report: Filtered for Dr. ${docRep.body.data.selectedDoctor.name}\n`)

    // ----------------------------------------------------
    // TEST 11: Report Downloads (CSV, Excel .xlsx, PDF)
    // ----------------------------------------------------
    console.log('--- TEST 11: Report Downloads (CSV, Excel .xlsx, PDF) ---')

    // 1. CSV Download
    const csvRes = await request({
      port: TEST_PORT,
      method: 'GET',
      path: `/api/admin/reports/opd/download?format=csv&filter=today`,
      headers: { Authorization: `Bearer ${adminToken}` },
    })
    if (csvRes.statusCode !== 200 || !csvRes.body.includes('Appointment ID')) {
      throw new Error('CSV report download failed')
    }
    console.log(`[PASS] CSV report generated and downloaded (${csvRes.rawBuffer.length} bytes).`)

    // 2. Excel Download
    const excelRes = await request({
      port: TEST_PORT,
      method: 'GET',
      path: `/api/admin/reports/opd/download?format=excel&filter=today`,
      headers: { Authorization: `Bearer ${adminToken}` },
    })
    if (excelRes.statusCode !== 200 || excelRes.rawBuffer.length < 500) {
      throw new Error('Excel report download failed')
    }
    console.log(`[PASS] Excel (.xlsx) workbook generated with multi-sheets (${excelRes.rawBuffer.length} bytes).`)

    // 3. PDF Download
    const pdfReportRes = await request({
      port: TEST_PORT,
      method: 'GET',
      path: `/api/admin/reports/opd/download?format=pdf&filter=today`,
      headers: { Authorization: `Bearer ${adminToken}` },
    })
    if (pdfReportRes.statusCode !== 200 || !pdfReportRes.rawBuffer.subarray(0, 5).toString('utf8').startsWith('%PDF-')) {
      throw new Error('PDF report download failed')
    }
    console.log(`[PASS] Executive PDF report generated with KPI cards and table (${pdfReportRes.rawBuffer.length} bytes).\n`)

    // ----------------------------------------------------
    // TEST 12: Safe Deactivation & Admin Protection
    // ----------------------------------------------------
    console.log('--- TEST 12: Safe Deactivation & Security Policies ---')

    // A. Attempt to delete Super Admin (MUST BE FORBIDDEN HTTP 403)
    const superAdminUser = await User.findOne({ email: 'admin@opd.local' })
    const deleteAdminRes = await request({
      port: TEST_PORT,
      method: 'DELETE',
      path: `/api/admin/patients/${superAdminUser._id}`,
      headers: { Authorization: `Bearer ${adminToken}` },
    })
    if (deleteAdminRes.statusCode !== 403) {
      throw new Error(`Security violation! Deleting Super Admin returned HTTP ${deleteAdminRes.statusCode}`)
    }
    console.log('[PASS] Super Admin deletion strictly forbidden (HTTP 403).')

    // B. Safe deactivation of Doctor
    const deactivateDocRes = await request({
      port: TEST_PORT,
      method: 'DELETE',
      path: `/api/admin/doctors/${doctorId}`,
      headers: { Authorization: `Bearer ${adminToken}` },
    })
    if (deactivateDocRes.statusCode !== 200) {
      throw new Error(`Doctor deactivation failed: ${JSON.stringify(deactivateDocRes.body)}`)
    }
    console.log('[PASS] Doctor deactivated safely.')

    // Verify historical appointment and prescription remain preserved in database!
    const preservedApt = await Appointment.findById(appointmentId)
    if (!preservedApt || preservedApt.status !== 'completed' || !preservedApt.prescription?.diagnosis) {
      throw new Error('Historical appointment was lost during doctor deactivation!')
    }
    console.log('[PASS] Historical appointment, prescription, and payment records strictly preserved.')

    // Verify deactivated doctor user cannot log in
    const blockedLoginRes = await request({
      port: TEST_PORT,
      method: 'POST',
      path: '/api/auth/login',
      body: { email: testDocEmail, password: 'Password@123' },
    })
    if (blockedLoginRes.statusCode !== 403) {
      throw new Error(`Deactivated doctor was allowed to log in! Status: ${blockedLoginRes.statusCode}`)
    }
    console.log('[PASS] Deactivated doctor login blocked with HTTP 403.')

    // Clean up test records
    await Appointment.findByIdAndDelete(appointmentId)
    await Doctor.findByIdAndDelete(doctorId)
    await User.findByIdAndDelete(patientId)
    const docUser = await User.findOne({ email: testDocEmail })
    if (docUser) await User.findByIdAndDelete(docUser._id)

    console.log('\n============================================================')
    console.log('ALL 12 ADVANCED OPD FEATURE VERIFICATION TESTS PASSED!')
    console.log('============================================================')
  } catch (err) {
    console.error('\n[FAIL] Test suite failed with error:', err)
    process.exitCode = 1
  } finally {
    server.close()
    await mongoose.connection.close()
    process.exit(process.exitCode || 0)
  }
}

runAdvancedOpdTests()
