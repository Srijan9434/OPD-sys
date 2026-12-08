import { useState } from 'react'
import toast from 'react-hot-toast'

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })
  const [submitted, setSubmitted] = useState(false)

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!form.name || !form.email || !form.message) {
      return toast.error('Please fill in all required fields.')
    }
    setSubmitted(true)
    toast.success('Your enquiry has been received. Our OPD help desk will contact you shortly.')
  }

  return (
    <div className="py-12 max-w-5xl mx-auto space-y-12">
      <div className="text-center space-y-3 max-w-xl mx-auto">
        <span className="text-xs font-bold uppercase tracking-wider text-primary bg-primary/10 px-3 py-1 rounded-full">
          Hospital Help Desk
        </span>
        <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">
          Get in Touch With Us
        </h1>
        <p className="text-xs sm:text-sm text-gray-500">
          Have queries about outpatient appointments, medical specialties, or doctor availability? We are here to assist.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
        {/* Contact Info Cards */}
        <div className="space-y-4 md:col-span-1">
          <div className="p-6 rounded-2xl border border-gray-100 bg-white shadow-xs space-y-1">
            <span className="text-2xl">📞</span>
            <h3 className="text-sm font-bold text-gray-900">OPD Help Line</h3>
            <p className="text-xs text-primary font-semibold">+91 1800-OPD-CARE</p>
            <p className="text-[11px] text-gray-400">Toll-free, Mon-Sat (8 AM - 8 PM)</p>
          </div>

          <div className="p-6 rounded-2xl border border-gray-100 bg-white shadow-xs space-y-1">
            <span className="text-2xl">✉️</span>
            <h3 className="text-sm font-bold text-gray-900">Email Inquiries</h3>
            <p className="text-xs text-primary font-semibold">support@opdcare.local</p>
            <p className="text-[11px] text-gray-400">Response within 2-4 business hours</p>
          </div>

          <div className="p-6 rounded-2xl border border-rose-100 bg-rose-50/50 shadow-xs space-y-1">
            <span className="text-2xl">🚨</span>
            <h3 className="text-sm font-bold text-rose-900">Medical Emergency</h3>
            <p className="text-xs text-rose-700 font-bold">Dial 108 / Emergency Unit</p>
            <p className="text-[11px] text-rose-600/80">
              For acute or life-threatening symptoms, immediately proceed to the emergency ward.
            </p>
          </div>
        </div>

        {/* Contact Form */}
        <div className="p-8 rounded-3xl border border-gray-100 bg-white shadow-sm md:col-span-2">
          {submitted ? (
            <div className="py-12 text-center space-y-3">
              <div className="text-5xl">✅</div>
              <h3 className="text-lg font-bold text-gray-900">Message Delivered</h3>
              <p className="text-xs text-gray-500 max-w-sm mx-auto">
                Thank you for contacting OPD Care. Our customer service desk has registered your query.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false)
                  setForm({ name: '', email: '', subject: '', message: '' })
                }}
                className="mt-4 rounded-xl bg-primary px-6 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#4b58dd]"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <h2 className="text-lg font-bold text-gray-900 mb-2">Send an Online Enquiry</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Ramesh Kumar"
                    className="w-full rounded-xl border border-gray-200 p-2.5 text-xs focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="yourname@example.com"
                    className="w-full rounded-xl border border-gray-200 p-2.5 text-xs focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700">Subject</label>
                <input
                  type="text"
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  placeholder="e.g. Appointment booking query, Department details"
                  className="w-full rounded-xl border border-gray-200 p-2.5 text-xs focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700">Message *</label>
                <textarea
                  required
                  rows="4"
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder="Describe your question or consultation requirement..."
                  className="w-full rounded-xl border border-gray-200 p-2.5 text-xs focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <button
                type="submit"
                className="rounded-xl bg-primary px-8 py-3 text-xs font-bold text-white shadow-xs hover:bg-[#4b58dd] transition cursor-pointer"
              >
                Submit Message
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

