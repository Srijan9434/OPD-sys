import mongoose from 'mongoose'

const connectDB = async () => {
  try {
    const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/opd'
    await mongoose.connect(mongoUri)
    console.log(`MongoDB connected: ${mongoUri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:****@')}`)
  } catch (err) {
    console.error('MongoDB connection failed:', err.message)
    process.exit(1)
  }
}

export default connectDB
