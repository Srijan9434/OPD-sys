import dotenv from 'dotenv'
import express from 'express'
import cors from 'cors'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Load environment variables from server directory .env
dotenv.config({ path: path.join(__dirname, '.env') })
dotenv.config() // also load root .env if present
process.env.JWT_SECRET = process.env.JWT_SECRET || 'opd_super_secret_key_change_me_123456'

import connectDB from './config/db.js'
import authRoutes from './routes/authRoutes.js'
import doctorRoutes from './routes/doctorRoutes.js'
import doctorPublicRoutes from './routes/doctorPublicRoutes.js'
import appointmentRoutes from './routes/appointmentRoutes.js'
import adminRoutes from './routes/adminRoutes.js'
import specialityRoutes from './routes/specialityRoutes.js'

const app = express()

// Default localhost development origins
const defaultOrigins = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5175',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5174',
  'http://127.0.0.1:5175',
]

const envOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean)

const clientUrlOrigin = process.env.CLIENT_URL ? [process.env.CLIENT_URL.trim()] : []
const frontendUrlOrigin = process.env.FRONTEND_URL ? [process.env.FRONTEND_URL.trim()] : []
const allowedOrigins = [...new Set([...defaultOrigins, ...envOrigins, ...clientUrlOrigin, ...frontendUrlOrigin])]

// Private LAN IP pattern to automatically allow other laptops on the same Wi-Fi / Local Network
const lanIpRegex = /^https?:\/\/(192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(:\d+)?$/

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
      if (!origin) return callback(null, true)

      // Allow configured origins
      if (allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        return callback(null, true)
      }

      // Allow any local loopback or local LAN connection
      if (
        origin.startsWith('http://localhost:') ||
        origin.startsWith('http://127.0.0.1:') ||
        lanIpRegex.test(origin)
      ) {
        return callback(null, true)
      }

      return callback(new Error(`CORS blocked for origin: ${origin}`))
    },
    credentials: true,
  })
)

app.use(express.json())

// Serve static uploaded files (Doctor profile images, etc.)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')))

app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Online OPD Management System API running',
    version: '2.0.0',
    status: 'healthy',
  })
})

app.use('/api/auth', authRoutes)
app.use('/api/doctor', doctorRoutes)
app.use('/api/doctors', doctorPublicRoutes)
app.use('/api/appointments', appointmentRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/specialities', specialityRoutes)

app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' })
})

const PORT = process.env.PORT || 5000
const HOST = process.env.HOST || '0.0.0.0'

export { app }

if (process.env.NODE_ENV !== 'test') {
  connectDB().then(() => {
    app.listen(PORT, HOST, () => {
      console.log(`=================================================`)
      console.log(`OPD Backend API Server running successfully!`)
      console.log(`Local Access:     http://localhost:${PORT}`)
      console.log(`LAN Multi-Laptop: http://${HOST}:${PORT}`)
      console.log(`Static Uploads:   http://localhost:${PORT}/uploads`)
      console.log(`=================================================`)
    })
  })
}
