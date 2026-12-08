import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import User from '../models/User.js'

const signToken = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' })

const userData = (u) => ({
  _id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
  phone: u.phone || '',
  age: u.age || '',
  gender: u.gender || '',
})

export const register = async (req, res) => {
  try {
    const { name, email, password, phone, age, gender } = req.body
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email and password are required' })
    }
    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' })
    }

    const normalizedEmail = String(email).trim().toLowerCase()
    const exists = await User.findOne({ email: normalizedEmail })
    if (exists) {
      return res.status(409).json({ success: false, message: 'Email already registered' })
    }

    const hashed = await bcrypt.hash(password, 10)
    // Patients register with role "user"
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashed,
      phone: phone ? String(phone).trim() : '',
      age: age ? Number(age) : undefined,
      gender: gender || '',
      role: 'user',
    })

    res.status(201).json({ success: true, data: { token: signToken(user._id), user: userData(user) } })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

export const login = async (req, res) => {
  try {
    const { email, password } = req.body
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' })
    }

    const normalizedEmail = String(email).trim().toLowerCase()
    const user = await User.findOne({ email: normalizedEmail }).select('+password')
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' })
    }
    if (user.isBlocked || user.isDeleted) {
      return res.status(403).json({
        success: false,
        message: 'This account has been deactivated. Please contact clinic administration.',
      })
    }

    res.json({ success: true, data: { token: signToken(user._id), user: userData(user) } })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}

export const getMe = (req, res) => {
  res.json({ success: true, data: userData(req.user) })
}

export const updateProfile = async (req, res) => {
  try {
    const { name, phone, age, gender } = req.body
    const user = await User.findById(req.user._id)
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' })
    }

    if (name) user.name = name.trim()
    if (phone !== undefined) user.phone = String(phone).trim()
    if (age !== undefined) user.age = age ? Number(age) : undefined
    if (gender !== undefined) user.gender = gender

    await user.save()

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: userData(user),
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
}
