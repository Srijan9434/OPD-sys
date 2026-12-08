import { Link } from 'react-router-dom'

export default function About() {
  return (
    <div className="py-12 max-w-5xl mx-auto space-y-16">
      {/* Hero */}
      <div className="text-center space-y-4 max-w-2xl mx-auto">
        <span className="text-xs font-bold uppercase tracking-wider text-primary bg-primary/10 px-3 py-1 rounded-full">
          About OPD Care System
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">
          Reinventing Outpatient Clinical Care for Patients & Doctors
        </h1>
        <p className="text-sm text-gray-600 leading-relaxed">
          OPD Care is a next-generation outpatient department management platform engineered to eliminate physical waiting lines,
          provide transparency in doctor availability, and issue instant, digitally verified medical prescriptions.
        </p>
      </div>

      {/* 3 Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          {
            icon: '⚡',
            title: 'Real-time Slot Booking',
            desc: 'Patients can view active clinical hours, avoid crowded waiting rooms, and confirm guaranteed consultation slots.',
          },
          {
            icon: '📄',
            title: 'Instant PDF Prescriptions',
            desc: 'Post-consultation digital prescriptions generated with PDFKit, accessible securely by patients at any time.',
          },
          {
            icon: '🛡️',
            title: 'Role-Based Security',
            desc: 'Strict isolation between patient portals, doctor clinical suites, and administrative oversight consoles.',
          },
        ].map((pillar, idx) => (
          <div
            key={idx}
            className="p-8 rounded-3xl border border-gray-100 bg-white shadow-xs space-y-3"
          >
            <div className="text-4xl">{pillar.icon}</div>
            <h3 className="text-base font-bold text-gray-900">{pillar.title}</h3>
            <p className="text-xs text-gray-500 leading-relaxed">{pillar.desc}</p>
          </div>
        ))}
      </div>

      {/* OPD Timings and Stats */}
      <div className="rounded-3xl bg-gradient-to-r from-primary to-indigo-700 text-white p-8 sm:p-12 shadow-xl shadow-primary/20 flex flex-col md:flex-row items-center justify-between gap-8">
        <div className="space-y-3 max-w-md">
          <h2 className="text-2xl font-bold">Clinical Outpatient Hours</h2>
          <p className="text-xs text-blue-100 leading-relaxed">
            Our outpatient clinical consultation departments operate six days a week. Urgent triage and online appointments are processed 24/7.
          </p>
          <div className="space-y-1 text-xs pt-2">
            <p className="font-semibold text-white">🗓️ Monday – Saturday: 8:00 AM – 8:00 PM</p>
            <p className="font-semibold text-white">🚨 Emergency Duty: 24/7 Round the Clock</p>
          </div>
        </div>

        <div className="flex gap-4">
          <Link
            to="/doctors"
            className="rounded-xl bg-white px-6 py-3 text-xs font-bold text-primary shadow-xs hover:bg-blue-50 transition"
          >
            Book a Consultation →
          </Link>
        </div>
      </div>
    </div>
  )
}

