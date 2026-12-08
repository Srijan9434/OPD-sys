import 'dotenv/config'
import mongoose from 'mongoose'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { app } from './server.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

let server
const PORT = 5099
const BASE_URL = `http://localhost:${PORT}/api`

const log = (msg, success = true) => {
  console.log(`${success ? '✓' : '✗'} ${msg}`)
}

const run = async () => {
  console.log('=================================================================')
  console.log('STARTING COMPLETE END-TO-END OPD SYSTEM VERIFICATION TEST')
  console.log('=================================================================\n')

  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/opd'
  await mongoose.connect(mongoUri)
  log(`Connected to MongoDB: ${mongoUri}`)

  // Start test server on port 5099
  await new Promise((resolve) => {
    server = app.listen(PORT, '0.0.0.0', resolve)
  })
  log(`Test server listening on port ${PORT}`)

  try {
    // -------------------------------------------------------------
    // Test 1: API Status Health Check
    // -------------------------------------------------------------
    console.log('\n--- 1. Testing API Health Check ---')
    const healthRes = await fetch(`http://localhost:${PORT}/`)
    const healthData = await healthRes.json()
    if (!healthData.success || healthData.status !== 'healthy') {
      throw new Error('Health check failed: ' + JSON.stringify(healthData))
    }
    log(`Backend API healthy: ${healthData.message}`)

    // -------------------------------------------------------------
    // Test 2: Admin Login
    // -------------------------------------------------------------
    console.log('\n--- 2. Testing Administrator Authentication ---')
    const adminLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@opd.local', password: 'Admin@123456' }),
    })
    const adminLogin = await adminLoginRes.json()
    if (!adminLogin.success || adminLogin.data?.user?.role !== 'admin') {
      throw new Error('Admin login failed: ' + JSON.stringify(adminLogin))
    }
    const adminToken = adminLogin.data.token
    log(`Super Admin authenticated successfully. User: ${adminLogin.data.user.name}`)

    // -------------------------------------------------------------
    // Test 3: Admin Doctor Creation
    // -------------------------------------------------------------
    console.log('\n--- 3. Testing Doctor Account & Profile Creation by Admin ---')
    const timestamp = Date.now()
    const docEmail = `dr.test_${timestamp}@opd.local`
    const docPassword = 'Doctor@123456'

    const createDocRes = await fetch(`${BASE_URL}/admin/doctors`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: 'Dr. Sarah Connor',
        email: docEmail,
        password: docPassword,
        phone: '+91 9876543210',
        speciality: 'Cardiology',
        degree: 'MBBS, MD (Cardiology)',
        experience: '9 Years',
        fee: 750,
        about: 'Senior Clinical Cardiologist specializing in adult preventive cardiology and echocardiography.',
        slots: ['9:00 am', '9:30 am', '10:00 am', '10:30 am', '11:00 am'],
      }),
    })
    const createDocData = await createDocRes.json()
    if (!createDocData.success || !createDocData.data?._id) {
      throw new Error('Failed to create doctor: ' + JSON.stringify(createDocData))
    }
    const createdDoctor = createDocData.data
    log(`Doctor created: ${createdDoctor.name} [ID: ${createdDoctor._id}]`)

    // -------------------------------------------------------------
    // Test 4: Multer Doctor Image Upload
    // -------------------------------------------------------------
    console.log('\n--- 4. Testing Multer Doctor Image Upload ---')
    // Create a 1x1 valid PNG in scratch or temp
    const pngBuffer = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64'
    )
    const testImgPath = path.join(__dirname, 'test_avatar.png')
    fs.writeFileSync(testImgPath, pngBuffer)

    const formData = new FormData()
    formData.append('image', new Blob([pngBuffer], { type: 'image/png' }), 'avatar.png')

    const uploadRes = await fetch(`${BASE_URL}/admin/doctors/${createdDoctor._id}/image`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
      },
      body: formData,
    })
    const uploadData = await uploadRes.json()
    if (!uploadData.success || !uploadData.data?.image) {
      throw new Error('Multer image upload failed: ' + JSON.stringify(uploadData))
    }
    const uploadedImagePath = uploadData.data.image
    log(`Multer image uploaded successfully: ${uploadedImagePath}`)

    // Verify image file is actually served statically over HTTP
    const staticImgRes = await fetch(`http://localhost:${PORT}${uploadedImagePath}`)
    if (staticImgRes.status !== 200) {
      throw new Error(`Static uploads route failed with status ${staticImgRes.status}`)
    }
    log(`Static image retrieval verified (HTTP 200 OK) from /uploads`)

    // Clean up temporary local test avatar
    if (fs.existsSync(testImgPath)) fs.unlinkSync(testImgPath)

    // -------------------------------------------------------------
    // Test 5: Doctor Authentication & Profile Editing
    // -------------------------------------------------------------
    console.log('\n--- 5. Testing Doctor Login & Profile Management ---')
    const docLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: docEmail, password: docPassword }),
    })
    const docLogin = await docLoginRes.json()
    if (!docLogin.success || docLogin.data?.user?.role !== 'doctor') {
      throw new Error('Doctor login failed: ' + JSON.stringify(docLogin))
    }
    const docToken = docLogin.data.token
    log(`Doctor authenticated successfully. Token acquired.`)

    // Doctor updates their own profile
    const updateProfileRes = await fetch(`${BASE_URL}/doctor/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${docToken}`,
      },
      body: JSON.stringify({
        fee: 800,
        about: 'Updated biography: Senior Clinical Cardiologist & Preventive Care Specialist.',
      }),
    })
    const updateProfileData = await updateProfileRes.json()
    if (!updateProfileData.success || updateProfileData.data?.fee !== 800) {
      throw new Error('Doctor profile update failed: ' + JSON.stringify(updateProfileData))
    }
    log(`Doctor updated consultation fee to ₹800`)

    // -------------------------------------------------------------
    // Test 6: Patient Registration, Login & Profile Update
    // -------------------------------------------------------------
    console.log('\n--- 6. Testing Patient Registration & Profile ---')
    const patientEmail = `patient_${timestamp}@example.com`
    const patientPassword = 'Patient@123456'

    const regRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Rohan Mehra',
        email: patientEmail,
        password: patientPassword,
        phone: '+91 9988776655',
        age: 32,
        gender: 'Male',
      }),
    })
    const regData = await regRes.json()
    if (!regData.success || regData.data?.user?.role !== 'user') {
      throw new Error('Patient registration failed: ' + JSON.stringify(regData))
    }
    const patientToken = regData.data.token
    const patientId = regData.data.user._id
    log(`Patient registered successfully: ${regData.data.user.name} [ID: ${patientId}]`)

    // Patient updates profile
    const patProfileRes = await fetch(`${BASE_URL}/auth/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${patientToken}`,
      },
      body: JSON.stringify({
        age: 33,
        phone: '+91 9988776650',
      }),
    })
    const patProfileData = await patProfileRes.json()
    if (!patProfileData.success || patProfileData.data?.age !== 33) {
      throw new Error('Patient profile update failed: ' + JSON.stringify(patProfileData))
    }
    log(`Patient updated profile successfully (Age: 33)`)

    // -------------------------------------------------------------
    // Test 7: Public Doctor Search & Slot Verification
    // -------------------------------------------------------------
    console.log('\n--- 7. Testing Public Doctor Directory & Speciality API ---')
    const publicDocsRes = await fetch(`${BASE_URL}/doctors?speciality=Cardiology`)
    const publicDocs = await publicDocsRes.json()
    if (!publicDocs.success || publicDocs.data.length === 0) {
      throw new Error('Public doctor search failed')
    }
    const foundDoc = publicDocs.data.find((d) => d._id === createdDoctor._id)
    if (!foundDoc) {
      throw new Error('Newly created doctor not found in public search')
    }
    log(`Public doctor directory verified. Found Dr. ${foundDoc.name} in Cardiology`)

    // -------------------------------------------------------------
    // Test 8: Patient Appointment Booking & Duplicate Prevention
    // -------------------------------------------------------------
    console.log('\n--- 8. Testing Appointment Booking & Conflict Guard ---')
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    const bookingDate = tomorrow.toISOString().split('T')[0]
    const bookingSlot = '9:30 am'

    const bookRes = await fetch(`${BASE_URL}/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${patientToken}`,
      },
      body: JSON.stringify({
        doctorId: createdDoctor._id,
        date: bookingDate,
        slot: bookingSlot,
        reason: 'Palpitations and chest pressure on exertion',
        paymentMode: 'cash',
      }),
    })
    const bookData = await bookRes.json()
    if (!bookData.success || !bookData.data?._id) {
      throw new Error('Appointment booking failed: ' + JSON.stringify(bookData))
    }
    const appointmentId = bookData.data._id
    log(`Appointment booked successfully [ID: ${appointmentId}] for ${bookingDate} at ${bookingSlot}`)

    // Test Duplicate Slot Booking (Conflict prevention)
    const duplicateRes = await fetch(`${BASE_URL}/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${patientToken}`,
      },
      body: JSON.stringify({
        doctorId: createdDoctor._id,
        date: bookingDate,
        slot: bookingSlot,
        reason: 'Another booking attempt for same slot',
      }),
    })
    if (duplicateRes.status !== 409) {
      throw new Error(`Expected 409 Conflict on duplicate slot booking, got ${duplicateRes.status}`)
    }
    log(`Duplicate slot conflict protection verified (HTTP 409 Conflict)`)

    // -------------------------------------------------------------
    // Test 9: Doctor Workflow (Status, Payment, Consultation)
    // -------------------------------------------------------------
    console.log('\n--- 9. Testing Doctor Consultation & Status Updates ---')
    // Doctor confirms appointment
    const confirmRes = await fetch(`${BASE_URL}/doctor/appointments/${appointmentId}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${docToken}`,
      },
      body: JSON.stringify({ status: 'confirmed' }),
    })
    const confirmData = await confirmRes.json()
    if (!confirmData.success || confirmData.data.status !== 'confirmed') {
      throw new Error('Doctor status update failed: ' + JSON.stringify(confirmData))
    }
    log(`Doctor confirmed appointment`)

    // Doctor marks cash payment as paid
    const paymentRes = await fetch(`${BASE_URL}/doctor/appointments/${appointmentId}/payment`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${docToken}`,
      },
    })
    const paymentData = await paymentRes.json()
    if (!paymentData.success || paymentData.data?.payment?.status !== 'paid') {
      throw new Error('Doctor mark payment paid failed: ' + JSON.stringify(paymentData))
    }
    log(`Doctor verified payment status: PAID`)

    // -------------------------------------------------------------
    // Test 10: PDF Prescription Generation & Patient Download
    // -------------------------------------------------------------
    console.log('\n--- 10. Testing PDFKit Prescription Generation & Secure Download ---')
    // Doctor completes consultation and records detailed prescription
    const prescriptionRes = await fetch(`${BASE_URL}/doctor/appointments/${appointmentId}/prescription`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${docToken}`,
      },
      body: JSON.stringify({
        symptoms: 'Mild episodic tachycardia, blood pressure 138/88 mmHg',
        diagnosis: 'Stage 1 Essential Hypertension & Sinus Tachycardia',
        treatment: 'Lifestyle modification, low sodium intake, daily aerobic exercise',
        medicines: [
          {
            name: 'Amlodipine Besylate',
            dosage: '5 mg',
            frequency: '1-0-0',
            duration: '30 days',
            instructions: 'Take once daily in the morning with water',
          },
          {
            name: 'Metoprolol Succinate ER',
            dosage: '25 mg',
            frequency: '0-0-1',
            duration: '15 days',
            instructions: 'Take after dinner',
          },
        ],
        notes: 'Monitor BP twice daily for two weeks. Avoid excessive caffeine intake.',
        followUpDate: 'Follow up in 2 weeks',
      }),
    })
    const prescriptionData = await prescriptionRes.json()
    if (!prescriptionData.success || prescriptionData.data.status !== 'completed') {
      throw new Error('Prescription recording failed: ' + JSON.stringify(prescriptionData))
    }
    log(`Doctor recorded prescription and completed consultation`)

    // Patient downloads their PDF prescription
    const pdfRes = await fetch(`${BASE_URL}/appointments/${appointmentId}/prescription/pdf`, {
      headers: {
        Authorization: `Bearer ${patientToken}`,
      },
    })
    if (pdfRes.status !== 200) {
      throw new Error(`PDF download failed with HTTP status ${pdfRes.status}`)
    }
    const contentType = pdfRes.headers.get('content-type')
    if (!contentType || !contentType.includes('application/pdf')) {
      throw new Error(`Expected application/pdf content type, received: ${contentType}`)
    }
    const pdfArrayBuffer = await pdfRes.arrayBuffer()
    const pdfHeader = Buffer.from(pdfArrayBuffer.slice(0, 5)).toString()
    if (pdfHeader !== '%PDF-') {
      throw new Error(`Invalid PDF header: ${pdfHeader}`)
    }
    log(`Patient successfully downloaded valid PDF prescription (${pdfArrayBuffer.byteLength} bytes, '%PDF-' valid)`)

    // Security Check: Unauthorized access to prescription
    const unauthorizedPdfRes = await fetch(`${BASE_URL}/appointments/${appointmentId}/prescription/pdf`)
    if (unauthorizedPdfRes.status !== 401) {
      throw new Error(`Expected 401 for unauthorized PDF request, received ${unauthorizedPdfRes.status}`)
    }
    log(`Prescription route protected against unauthorized unauthenticated requests (HTTP 401)`)

    // -------------------------------------------------------------
    // Test 11: Admin Deletion Endpoints (Doctors & Patients)
    // -------------------------------------------------------------
    console.log('\n--- 11. Testing Administrative Deletion & Cleanup ---')
    // Admin creates temporary patient and deletes
    const tempPatRes = await fetch(`${BASE_URL}/admin/patients`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: 'Temp Patient',
        email: `temp_${timestamp}@example.com`,
        password: 'Password@123',
      }),
    })
    const tempPat = await tempPatRes.json()
    const tempPatId = tempPat.data?._id

    const delPatRes = await fetch(`${BASE_URL}/admin/patients/${tempPatId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    })
    const delPatData = await delPatRes.json()
    if (!delPatData.success) {
      throw new Error('Admin delete patient failed: ' + JSON.stringify(delPatData))
    }
    log(`Admin deleted patient account successfully`)

    console.log('\n=================================================================')
    console.log('ALL 11 END-TO-END VERIFICATION TESTS PASSED SUCCESSFULLY! ✓✓✓')
    console.log('=================================================================')
  } finally {
    if (server) server.close()
    await mongoose.disconnect()
  }
}

run().catch((err) => {
  console.error('\n❌ E2E TEST FAILED:', err.message)
  if (server) server.close()
  mongoose.disconnect().finally(() => process.exit(1))
})

