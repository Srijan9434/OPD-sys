import 'dotenv/config'
import mongoose from 'mongoose'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import User from '../models/User.js'
import Doctor from '../models/Doctor.js'
import Appointment from '../models/Appointments.js'
import Speciality from '../models/Speciality.js'
import Bill from '../models/Bill.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const backupDir = path.join(__dirname, '..', 'backups')
if (!fs.existsSync(backupDir)) {
  fs.mkdirSync(backupDir, { recursive: true })
}

const run = async () => {
  const args = process.argv.slice(2)
  const isBackupOnly = args.includes('--backup-only')
  const isConfirmed = args.includes('--confirm')

  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/opd'
  console.log('Connecting to MongoDB at:', mongoUri)
  await mongoose.connect(mongoUri)

  console.log('\n--- 1. BACKING UP CURRENT DATABASE ---')
  const [users, doctors, appointments, specialities, bills] = await Promise.all([
    User.find({}).lean(),
    Doctor.find({}).lean(),
    Appointment.find({}).lean(),
    Speciality.find({}).lean(),
    Bill.find({}).lean(),
  ])

  const backupData = {
    timestamp: new Date().toISOString(),
    collections: {
      users,
      doctors,
      appointments,
      specialities,
      bills,
    },
    counts: {
      users: users.length,
      doctors: doctors.length,
      appointments: appointments.length,
      specialities: specialities.length,
      bills: bills.length,
    },
  }

  const timestampStr = new Date().toISOString().replace(/[:.]/g, '-')
  const backupFile = path.join(backupDir, `opd-backup-${timestampStr}.json`)
  fs.writeFileSync(backupFile, JSON.stringify(backupData, null, 2), 'utf-8')
  console.log(`✓ Backup successfully created at: ${backupFile}`)
  console.log(`  - Users backed up: ${users.length}`)
  console.log(`  - Doctors backed up: ${doctors.length}`)
  console.log(`  - Appointments backed up: ${appointments.length}`)
  console.log(`  - Bills backed up: ${bills.length}`)
  console.log(`  - Specialities backed up: ${specialities.length}`)

  if (isBackupOnly) {
    console.log('\n[INFO] --backup-only flag provided. No records were deleted.')
    await mongoose.disconnect()
    process.exit(0)
  }

  const adminUsers = users.filter((u) => u.role === 'admin')
  const doctorUsers = users.filter((u) => u.role === 'doctor')
  const patientUsers = users.filter((u) => u.role === 'user')

  console.log('\n--- 2. DATABASE CLEANUP AUDIT ---')
  console.log(`Admin accounts (WILL BE PRESERVED): ${adminUsers.length}`)
  adminUsers.forEach((a) => console.log(`  * ${a.name} (${a.email}) [ID: ${a._id}]`))
  console.log(`Doctor accounts to be removed: ${doctorUsers.length}`)
  console.log(`Patient accounts to be removed: ${patientUsers.length}`)
  console.log(`Doctor profile documents to be removed: ${doctors.length}`)
  console.log(`Appointment documents to be removed: ${appointments.length}`)
  console.log(`Speciality documents (WILL BE PRESERVED): ${specialities.length}`)

  if (!isConfirmed) {
    console.log('\n====================================================================')
    console.log('SAFETY WARNING: Deletion was NOT performed.')
    console.log('To confirm deletion of test doctors, patients and appointments, run:')
    console.log('  node scripts/cleanDatabase.js --confirm')
    console.log('====================================================================')
    await mongoose.disconnect()
    process.exit(0)
  }

  console.log('\n--- 3. EXECUTING SAFE CLEANUP ---')
  const deletedAppointments = await Appointment.deleteMany({})
  console.log(`✓ Deleted ${deletedAppointments.deletedCount} appointment record(s)`)

  const deletedBills = await Bill.deleteMany({})
  console.log(`✓ Deleted ${deletedBills.deletedCount} bill record(s)`)

  const deletedDoctors = await Doctor.deleteMany({})
  console.log(`✓ Deleted ${deletedDoctors.deletedCount} doctor record(s)`)

  const deletedUsers = await User.deleteMany({ role: { $ne: 'admin' } })
  console.log(`✓ Deleted ${deletedUsers.deletedCount} patient and doctor user record(s)`)

  const remainingAdmins = await User.countDocuments({ role: 'admin' })
  console.log(`✓ Verified ${remainingAdmins} Super Admin account(s) safely preserved`)

  console.log('\n✓ Database cleanup completed successfully!')
  await mongoose.disconnect()
  process.exit(0)
}

run().catch((err) => {
  console.error('Database cleanup error:', err)
  process.exit(1)
})

