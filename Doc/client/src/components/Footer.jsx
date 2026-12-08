import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="mt-28 border-t border-gray-100 bg-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-2">
            <div className="flex items-center gap-3 mb-4">
              <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#5f6fff] text-white font-bold">
                ✚
              </div>
              <span className="text-xl font-bold text-gray-900">OPD Care</span>
            </div>
            <p className="max-w-md text-sm text-gray-500 leading-relaxed mb-6">
              Modern Online OPD Management System delivering hassle-free outpatient clinical consultations,
              instant appointment scheduling, specialist search, and downloadable PDF prescriptions.
            </p>
            <div className="flex items-center gap-4 text-xs text-gray-500">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 font-medium">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                Live OPD Queues Operational
              </span>
            </div>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-gray-900 mb-4">
              Patient Services
            </p>
            <ul className="space-y-2.5 text-sm text-gray-600">
              <li>
                <Link to="/" className="hover:text-primary transition">Home</Link>
              </li>
              <li>
                <Link to="/doctors" className="hover:text-primary transition">Find Specialists</Link>
              </li>
              <li>
                <Link to="/my-appointments" className="hover:text-primary transition">My Appointments</Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-primary transition">About Hospital</Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-primary transition">Contact & Emergency</Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-gray-900 mb-4">
              Hospital Portals & Help
            </p>
            <ul className="space-y-2.5 text-sm text-gray-600">
              <li>
                <a href="/doctor/login" className="hover:text-primary transition font-medium">Doctor Portal Login →</a>
              </li>
              <li>
                <a href="/admin/login" className="hover:text-primary transition font-medium">Admin Dashboard →</a>
              </li>
              <li className="pt-2 text-xs text-gray-500">
                <span className="font-semibold text-gray-700 block">Emergency Helpline:</span>
                +91 1800-OPD-CARE (Toll Free)
              </li>
              <li className="text-xs text-gray-500">
                <span className="font-semibold text-gray-700 block">Help Desk Email:</span>
                support@opdcare.local
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-400">
          <p>© {new Date().getFullYear()} OPD Care Healthcare Systems. All rights reserved.</p>
          <div className="flex gap-6">
            <span>HIPAA-Compliant Architecture</span>
            <span>Encrypted Records</span>
            <span>24/7 Outpatient Support</span>
          </div>
        </div>
      </div>
    </footer>
  )
}
