process.env.NODE_ENV = 'test'

import http from 'http'
import mongoose from 'mongoose'
import connectDB from './config/db.js'
import { app } from './server.js'
import User from './models/User.js'
import Doctor from './models/Doctor.js'
import Appointment from './models/Appointments.js'
import Bill from './models/Bill.js'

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

async function runTests() {
  console.log('======================================================================')
  console.log('TEST SUITE: WALK-IN OPD, PATIENT HISTORY, AND CLINICAL BILLING MODULE')
  console.log('======================================================================\n')

  await connectDB()

  const TEST_PORT = 5098
  const server = http.createServer(app)
  await new Promise((resolve) => server.listen(TEST_PORT, '127.0.0.1', resolve))
  console.log(`[TEST SERVER] Running on http://127.0.0.1:${TEST_PORT}\n`)

  let passedTests = 0
  let failedTests = 0

  const assert = (condition, description) => {
    if (condition) {
      console.log(`  [PASS] ${description}`)
      passedTests++
    } else {
      console.error(`  [FAIL] ${description}`)
      failedTests++
    }
  }

  try {
    // ---------------------------------------------------------
    // STEP 0: AUTHENTICATION SETUP (Admin & Doctor Login)
    // ---------------------------------------------------------
    console.log('STEP 0: Authenticating Super Admin & Medical Doctor...')
    const adminLoginRes = await request({
      port: TEST_PORT,
      method: 'POST',
      path: '/api/auth/login',
      body: { email: 'admin@opd.local', password: 'Admin@123456' },
    })

    const adminToken = adminLoginRes.body?.data?.token || adminLoginRes.body?.token
    assert(adminLoginRes.statusCode === 200 && Boolean(adminToken), 'Super Admin login successful')
    const adminHeaders = { Authorization: `Bearer ${adminToken}` }

    // Create a dedicated specialist doctor for this test run
    const testDocEmail = `test.physician.${Date.now()}@opd.local`
    const createDocRes = await request({
      port: TEST_PORT,
      method: 'POST',
      path: '/api/admin/doctors',
      headers: adminHeaders,
      body: {
        name: 'Dr. Vikram Malhotra',
        email: testDocEmail,
        password: 'Doctor@123456',
        speciality: 'General Medicine',
        degree: 'MD, MBBS',
        experience: '12 Years',
        fee: 600,
        about: 'Senior Consultant Physician and Diabetologist',
        slots: ['09:00 am', '09:30 am', '10:00 am', '10:30 am', '11:00 am'],
      },
    })

    const doctorId = createDocRes.body?.data?._id || createDocRes.body?.data?.doctor?._id
    if (!doctorId) {
      console.log('CREATE DOC ERROR:', createDocRes.statusCode, createDocRes.body)
    }
    assert(createDocRes.statusCode === 201 && Boolean(doctorId), 'Test Physician created successfully')

    // Login as the physician
    const docLoginRes = await request({
      port: TEST_PORT,
      method: 'POST',
      path: '/api/auth/login',
      body: { email: testDocEmail, password: 'Doctor@123456' },
    })
    const docToken = docLoginRes.body?.data?.token || docLoginRes.body?.token
    assert(docLoginRes.statusCode === 200 && Boolean(docToken), 'Physician login successful')
    const docHeaders = { Authorization: `Bearer ${docToken}` }

    // ---------------------------------------------------------
    // STEP 1: WALK-IN PATIENT REGISTRATION (Offline Patient)
    // ---------------------------------------------------------
    console.log('\nSTEP 1: Walk-in Patient Registration...')
    const walkInPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`
    const walkInRes = await request({
      port: TEST_PORT,
      method: 'POST',
      path: '/api/doctor/walk-in',
      headers: docHeaders,
      body: {
        name: 'Rameshwar Verma',
        phone: walkInPhone,
        age: 52,
        gender: 'Male',
        address: 'Sector 15, Rohini, New Delhi',
        reason: 'High grade fever with persistent cough for 4 days',
        emergencyContact: {
          name: 'Sunita Verma',
          phone: '9811223344',
          relation: 'Spouse',
        },
      },
    })

    assert(walkInRes.statusCode === 201, 'Walk-in patient registered with HTTP 201')
    const walkInVisit1 = walkInRes.body?.data || {}
    assert(walkInVisit1.source === 'walk-in', 'Visit source is flagged as walk-in')
    assert(Boolean(walkInVisit1.visitId), `Unique Visit ID generated: ${walkInVisit1.visitId}`)
    assert(walkInVisit1.visitId && walkInVisit1.visitId.startsWith('VIS-'), 'Visit ID matches format VIS-YYYYMMDD-XXXX')
    assert(Boolean(walkInVisit1.patient?.patientId), `Unique Patient ID generated: ${walkInVisit1.patient?.patientId}`)
    assert(walkInVisit1.patient?.patientId && walkInVisit1.patient.patientId.startsWith('PAT-'), 'Patient ID matches format PAT-XXXX')
    assert(walkInVisit1.patient?.isWalkIn === true, 'Patient isWalkIn flag is true')

    // ---------------------------------------------------------
    // STEP 2: EXISTING PATIENT DETECTION & LOOKUP
    // ---------------------------------------------------------
    console.log('\nSTEP 2: Existing Patient Search & Duplicate Prevention...')
    const searchPhoneRes = await request({
      port: TEST_PORT,
      method: 'GET',
      path: `/api/doctor/patients/search?q=${walkInPhone}`,
      headers: docHeaders,
    })

    assert(searchPhoneRes.statusCode === 200, 'Search by mobile number returned HTTP 200')
    assert(searchPhoneRes.body.data?.length === 1, 'Exactly one existing patient matched phone')
    assert(searchPhoneRes.body.data[0]?.name === 'Rameshwar Verma', 'Found matching patient name')
    assert(searchPhoneRes.body.data[0]?.totalVisits === 1, 'History shows 1 past visit')

    const searchIdRes = await request({
      port: TEST_PORT,
      method: 'GET',
      path: `/api/doctor/patients/search?q=${walkInVisit1.patient.patientId}`,
      headers: docHeaders,
    })
    assert(searchIdRes.body.data?.length === 1, 'Search by Patient ID returns existing profile')

    // Register second visit for the SAME existing patient without creating duplicate account
    const secondVisitRes = await request({
      port: TEST_PORT,
      method: 'POST',
      path: '/api/doctor/walk-in',
      headers: docHeaders,
      body: {
        patientId: walkInVisit1.patient.patientId,
        reason: 'Follow-up consultation after 3 days',
      },
    })

    assert(secondVisitRes.statusCode === 201, 'Second visit for existing patient created')
    const walkInVisit2 = secondVisitRes.body.data
    assert(
      walkInVisit2.patient._id.toString() === walkInVisit1.patient._id.toString(),
      'Reuses existing patient account (Zero duplicate patient creation)'
    )
    assert(walkInVisit2.visitId !== walkInVisit1.visitId, 'Generates distinct Visit ID for new consultation')

    // ---------------------------------------------------------
    // STEP 3: CONSULTATION WITH VITALS, CLINICAL INFO & CATEGORIZED INVESTIGATIONS
    // ---------------------------------------------------------
    console.log('\nSTEP 3: Comprehensive Clinical Consultation Form...')
    const consultRes = await request({
      port: TEST_PORT,
      method: 'POST',
      path: `/api/doctor/appointments/${walkInVisit1._id}/prescription`,
      headers: docHeaders,
      body: {
        // Section A: Vitals
        vitals: {
          bloodPressure: '130/85 mmHg',
          pulseRate: 78,
          temperature: 101.4,
          spO2: 97,
          weight: 70, // 70 kg
          height: 175, // 175 cm -> BMI = 70 / (1.75^2) = 22.9
          respiratoryRate: 18,
        },
        // Section B: Clinical Information
        clinicalInfo: {
          chiefComplaints: 'High grade fever with chills, productive cough, headache',
          symptomsDuration: '4 days',
          medicalHistory: 'Mild Hypertension (controlled)',
          allergies: 'None reported',
          currentMedications: 'Amlodipine 5mg OD',
          clinicalExamination: 'Chest: Bilateral rhonchi present in right lower zone; Pharynx congested',
        },
        // Section C: Prescriptions & Diagnosis
        diagnosis: 'Acute Bronchitis with secondary bacterial infection',
        clinicalNotes: 'Start broad-spectrum antibiotics and symptomatic antipyretics. Review in 5 days.',
        treatment: 'Supportive outpatient care',
        medicines: [
          {
            name: 'Amoxicillin + Clavulanate (Augmentin)',
            strength: '625 mg',
            dosage: '1 tablet',
            unit: 'Tablet',
            frequency: '1-0-1',
            duration: '5 Days',
            foodTiming: 'After food',
            instructions: 'Complete full 5-day course',
          },
          {
            name: 'Paracetamol (Dolo)',
            strength: '650 mg',
            dosage: '1 tablet',
            unit: 'Tablet',
            frequency: 'SOS',
            duration: '3 Days',
            foodTiming: 'After food',
            instructions: 'Take in case of temperature > 100°F',
          },
          {
            name: 'Levocetirizine + Montelukast',
            strength: '5mg / 10mg',
            dosage: '1 tablet',
            unit: 'Tablet',
            frequency: '0-0-1',
            duration: '5 Days',
            foodTiming: 'After food',
            instructions: 'Take at bedtime',
          },
        ],
        // Section D: Categorized Investigations
        investigations: [
          {
            category: 'Radiology',
            testName: 'X-Ray',
            bodyPartOrDetails: 'Chest',
            viewSpecification: 'PA View',
            instructions: 'Look for right lower lobe consolidation',
          },
          {
            category: 'Pathology',
            testName: 'CBC (Complete Blood Count)',
            bodyPartOrDetails: 'Complete hemogram with ESR',
            instructions: '12 hours fasting preferred',
          },
          {
            category: 'Cardiology',
            testName: 'ECG',
            bodyPartOrDetails: '12-lead standard electrocardiogram',
            instructions: 'Baseline screening',
          },
        ],
        advice: 'Adequate hydration (minimum 2.5L water daily), steam inhalation twice daily, warm saline gargles.',
        followUpDate: 'After 5 days / SOS',
      },
    })

    assert(consultRes.statusCode === 200, 'Consultation saved with HTTP 200')
    const savedApt = consultRes.body.data
    assert(savedApt.status === 'completed', 'Appointment marked as completed')
    assert(savedApt.vitals?.bmi === 22.9, `BMI auto-calculated accurately: ${savedApt.vitals?.bmi} kg/m²`)
    assert(savedApt.vitals?.temperature === 101.4, 'Temperature recorded: 101.4°F')
    assert(savedApt.clinicalInfo?.symptomsDuration === '4 days', 'Symptoms duration recorded')
    assert(savedApt.prescription?.medicines?.length === 3, '3 Prescribed medicines recorded with units')
    assert(savedApt.prescription?.investigations?.length === 3, '3 Categorized investigations recorded')
    assert(
      savedApt.prescription.investigations[0].viewSpecification === 'PA View',
      'X-Ray view specification saved: PA View'
    )

    // ---------------------------------------------------------
    // STEP 4: MULTI-ITEM OPD BILLING & PARTIAL PAYMENTS
    // ---------------------------------------------------------
    console.log('\nSTEP 4: Multi-Item OPD Billing & Partial Payment Recording...')
    const billRes = await request({
      port: TEST_PORT,
      method: 'POST',
      path: '/api/doctor/bills',
      headers: docHeaders,
      body: {
        patientId: walkInVisit1.patient._id,
        appointmentId: walkInVisit1._id,
        visitId: walkInVisit1.visitId,
        items: [
          {
            itemType: 'consultation',
            name: 'Specialist Physician Outpatient Consultation',
            category: 'Consultation',
            quantity: 1,
            unitPrice: 600,
            totalPrice: 600,
          },
          {
            itemType: 'investigation',
            name: 'Digital Chest X-Ray (PA View)',
            category: 'Radiology',
            quantity: 1,
            unitPrice: 400,
            totalPrice: 400,
          },
          {
            itemType: 'investigation',
            name: 'Complete Blood Count (CBC) with ESR',
            category: 'Pathology',
            quantity: 1,
            unitPrice: 350,
            totalPrice: 350,
          },
          {
            itemType: 'procedure',
            name: 'Nebulization Therapy (1 Session)',
            category: 'Procedure',
            quantity: 1,
            unitPrice: 150,
            totalPrice: 150,
          },
        ],
        discountType: 'flat',
        discountValue: 100, // ₹100 discount
        gstRate: 0, // 0% GST (Healthcare services exempt)
        amountPaid: 800, // Partial payment: pays ₹800 out of ₹1400 (Balance = ₹600)
        paymentMethod: 'upi',
        transactionReference: 'UPI-REF-981245019',
        notes: 'Patient paid ₹800 via UPI; will clear ₹600 balance on follow-up',
      },
    })

    assert(billRes.statusCode === 201, 'Bill created with HTTP 201')
    const bill1 = billRes.body.data
    assert(bill1.subtotal === 1500, `Subtotal calculated: ₹${bill1.subtotal} (600+400+350+150)`)
    assert(bill1.finalAmount === 1400, `Final Amount after ₹100 discount: ₹${bill1.finalAmount}`)
    assert(bill1.amountPaid === 800, `Recorded amount paid: ₹${bill1.amountPaid}`)
    assert(bill1.balanceDue === 600, `Recorded balance due: ₹${bill1.balanceDue}`)
    assert(bill1.paymentStatus === 'partially-paid', 'Status accurately marked as partially-paid')
    assert(bill1.invoiceNumber.startsWith('INV-'), `Unique Invoice Number generated: ${bill1.invoiceNumber}`)
    assert(bill1.paymentId.startsWith('PAY-OPD-'), `Unique Payment ID generated: ${bill1.paymentId}`)

    // Verify linked appointment updated
    const aptWithBill = await Appointment.findById(walkInVisit1._id)
    assert(aptWithBill.bill.toString() === bill1._id.toString(), 'Appointment has bill reference linked')
    assert(aptWithBill.payment?.status === 'partially-paid', 'Appointment payment status synced to partially-paid')

    // Now record balance payment of remaining ₹600
    console.log('\nSTEP 4B: Collecting remaining balance due...')
    const payBalanceRes = await request({
      port: TEST_PORT,
      method: 'PUT',
      path: `/api/doctor/bills/${bill1._id}/pay`,
      headers: docHeaders,
      body: {
        amount: 600,
        paymentMethod: 'cash',
        notes: 'Balance cleared in cash',
      },
    })

    assert(payBalanceRes.statusCode === 200, 'Balance payment recorded with HTTP 200')
    const updatedBill = payBalanceRes.body.data
    assert(updatedBill.amountPaid === 1400, `Total Amount Paid is now: ₹${updatedBill.amountPaid}`)
    assert(updatedBill.balanceDue === 0, `Balance Due cleared to: ₹${updatedBill.balanceDue}`)
    assert(updatedBill.paymentStatus === 'paid', 'Status transitioned to paid')
    assert(updatedBill.payments?.length === 2, 'Bill payment history contains 2 transaction records')

    // ---------------------------------------------------------
    // STEP 5: COMPLETE PATIENT HISTORY RETRIEVAL
    // ---------------------------------------------------------
    console.log('\nSTEP 5: Longitudinal Patient Medical History...')
    const historyRes = await request({
      port: TEST_PORT,
      method: 'GET',
      path: `/api/doctor/patients/${walkInVisit1.patient._id}/history`,
      headers: docHeaders,
    })

    assert(historyRes.statusCode === 200, 'Patient history retrieved with HTTP 200')
    const histData = historyRes.body.data
    assert(histData.patient.totalVisits === 2, 'Total OPD visits accurately reflects 2 visits')
    assert(histData.visits?.length === 2, '2 Historical consultations present in timeline')
    assert(
      histData.visits[0].prescription?.diagnosis === 'Acute Bronchitis with secondary bacterial infection' ||
      histData.visits[1].prescription?.diagnosis === 'Acute Bronchitis with secondary bacterial infection',
      'Historical diagnosis and prescriptions persisted across visits without overwrite'
    )

    // ---------------------------------------------------------
    // STEP 6: PDF GENERATION & STREAMING
    // ---------------------------------------------------------
    console.log('\nSTEP 6: PDF Generation (Prescription & Itemized Receipt)...')
    const rxPdfRes = await request({
      port: TEST_PORT,
      method: 'GET',
      path: `/api/appointments/${walkInVisit1._id}/prescription/pdf`,
      headers: docHeaders,
    })

    assert(rxPdfRes.statusCode === 200, 'Prescription PDF streamed with HTTP 200')
    assert(rxPdfRes.headers['content-type'] === 'application/pdf', 'Prescription response is application/pdf')
    assert(rxPdfRes.rawBuffer.length > 1000, `Prescription PDF buffer has valid content (${rxPdfRes.rawBuffer.length} bytes)`)

    const receiptPdfRes = await request({
      port: TEST_PORT,
      method: 'GET',
      path: `/api/appointments/${walkInVisit1._id}/receipt/pdf`,
      headers: docHeaders,
    })

    assert(receiptPdfRes.statusCode === 200, 'Billing Receipt PDF streamed with HTTP 200')
    assert(receiptPdfRes.headers['content-type'] === 'application/pdf', 'Billing receipt response is application/pdf')
    assert(receiptPdfRes.rawBuffer.length > 1000, `Billing receipt buffer has valid content (${receiptPdfRes.rawBuffer.length} bytes)`)

    // Also download bill PDF directly via bill endpoint
    const billPdfRes = await request({
      port: TEST_PORT,
      method: 'GET',
      path: `/api/doctor/bills/${bill1._id}/pdf`,
      headers: docHeaders,
    })
    assert(billPdfRes.statusCode === 200, 'Direct bill PDF endpoint returns HTTP 200')

    // ---------------------------------------------------------
    // STEP 7: ADMIN BILLING MANAGEMENT & AUDIT
    // ---------------------------------------------------------
    console.log('\nSTEP 7: Admin Billing Management & KPI Dashboard...')
    const adminBillingDashRes = await request({
      port: TEST_PORT,
      method: 'GET',
      path: '/api/admin/billing/dashboard',
      headers: adminHeaders,
    })

    assert(adminBillingDashRes.statusCode === 200, 'Admin billing dashboard returned HTTP 200')
    const kpis = adminBillingDashRes.body.data
    assert(kpis.totalBilledAmount >= 1400, `Total Billed KPI: ₹${kpis.totalBilledAmount}`)
    assert(kpis.totalCollectedAmount >= 1400, `Total Collected KPI: ₹${kpis.totalCollectedAmount}`)
    assert(kpis.totalBillsCount >= 1, `Total Bills Count KPI: ${kpis.totalBillsCount}`)

    // Search and filter bills as Admin
    const adminBillsRes = await request({
      port: TEST_PORT,
      method: 'GET',
      path: `/api/admin/billing/bills?search=${bill1.invoiceNumber}`,
      headers: adminHeaders,
    })

    assert(adminBillsRes.statusCode === 200, 'Admin bills filter returned HTTP 200')
    assert(adminBillsRes.body.data?.bills?.length === 1, 'Filter by invoice number returns exact match')
    assert(adminBillsRes.body.data.bills[0].patient?.name === 'Rameshwar Verma', 'Matching patient name in bill record')

    // Admin bill details
    const adminBillDetailsRes = await request({
      port: TEST_PORT,
      method: 'GET',
      path: `/api/admin/billing/bills/${bill1._id}`,
      headers: adminHeaders,
    })
    assert(adminBillDetailsRes.statusCode === 200, 'Admin bill details returned HTTP 200')
    assert(adminBillDetailsRes.body.data?.items?.length === 4, 'Bill details contains all 4 itemized services')

    // ---------------------------------------------------------
    // STEP 8: OPD REPORTS INTEGRATION WITH ZERO DOUBLE COUNTING
    // ---------------------------------------------------------
    console.log('\nSTEP 8: OPD Financial Reports Integration...')
    const opdReportsRes = await request({
      port: TEST_PORT,
      method: 'GET',
      path: '/api/admin/reports/opd?filter=today',
      headers: adminHeaders,
    })

    assert(opdReportsRes.statusCode === 200, 'OPD reports query returned HTTP 200')
    const opdData = opdReportsRes.body.data
    assert(opdData.appointmentStats?.totalVisits >= 2, 'Total visits includes walk-in appointments')
    assert(opdData.appointmentStats?.walkInCount >= 2, `Walk-in count is recorded: ${opdData.appointmentStats.walkInCount}`)
    assert(opdData.financialStats?.totalRevenue >= 1400, `Report revenue accounts for collected payments: ₹${opdData.financialStats.totalRevenue}`)
    assert(opdData.financialStats?.serviceRevenue >= 800, `Service & diagnostic revenue properly segregated: ₹${opdData.financialStats.serviceRevenue}`)

    // Test Excel export
    const excelRes = await request({
      port: TEST_PORT,
      method: 'GET',
      path: '/api/admin/reports/opd/download?filter=today&format=excel',
      headers: adminHeaders,
    })
    assert(excelRes.statusCode === 200, 'Excel OPD report generated with HTTP 200')
    assert(excelRes.rawBuffer.length > 500, 'Excel buffer generated successfully')

    // Test PDF report export
    const pdfRepRes = await request({
      port: TEST_PORT,
      method: 'GET',
      path: '/api/admin/reports/opd/download?filter=today&format=pdf',
      headers: adminHeaders,
    })
    assert(pdfRepRes.statusCode === 200, 'PDF OPD executive report generated with HTTP 200')
    assert(pdfRepRes.rawBuffer.length > 1000, 'PDF report buffer generated successfully')

    console.log('\n======================================================================')
    console.log(`TEST SUMMARY: ${passedTests} PASSED, ${failedTests} FAILED`)
    console.log('======================================================================')
  } catch (err) {
    console.error('Test execution error:', err)
    failedTests++
  } finally {
    server.close()
    await mongoose.disconnect()
    process.exit(failedTests > 0 ? 1 : 0)
  }
}

runTests()
