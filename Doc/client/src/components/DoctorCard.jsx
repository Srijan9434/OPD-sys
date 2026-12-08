import { useNavigate } from 'react-router-dom'
import { getFullImageUrl } from '../api/axios'

export default function DoctorCard({ doctor }) {
  const navigate = useNavigate()
  const rawImage = getFullImageUrl(doctor.image)

  return (
    <div
      onClick={() => navigate(`/appointment/${doctor._id}`)}
      className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:border-primary/30 hover:shadow-xl cursor-pointer"
    >
      <div>
        <div className="relative h-56 w-full overflow-hidden bg-gradient-to-b from-[#eef2ff] to-[#f8faff] flex items-center justify-center">
          {rawImage ? (
            <img
              src={rawImage}
              alt={doctor.name}
              onError={(e) => {
                e.target.style.display = 'none'
                e.target.nextSibling.style.display = 'flex'
              }}
              className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-105"
            />
          ) : null}
          <div
            className={`h-full w-full flex-col items-center justify-center text-primary/40 ${
              rawImage ? 'hidden' : 'flex'
            }`}
          >
            <span className="text-5xl font-bold">🩺</span>
          </div>

          <div className="absolute top-3 right-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium shadow-xs ${
                doctor.available
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20'
                  : 'bg-rose-50 text-rose-700 ring-1 ring-rose-600/20'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  doctor.available ? 'bg-emerald-500 animate-pulse' : 'bg-rose-400'
                }`}
              />
              {doctor.available ? 'Available' : 'Unavailable'}
            </span>
          </div>

          <div className="absolute bottom-3 left-3">
            <span className="rounded-lg bg-white/90 backdrop-blur-xs px-2.5 py-1 text-xs font-semibold text-gray-800 shadow-xs">
              ₹{doctor.fee ?? 500}
            </span>
          </div>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-xs text-primary font-semibold tracking-wider uppercase mb-1">
            <span>{doctor.speciality}</span>
            {doctor.experience && <span className="text-gray-500 lowercase">{doctor.experience}</span>}
          </div>

          <h3 className="text-lg font-bold text-gray-900 group-hover:text-primary transition-colors">
            {doctor.name}
          </h3>

          <p className="text-xs text-gray-500 mt-0.5">
            {doctor.degree || 'MBBS'}
          </p>

          {doctor.about && (
            <p className="mt-2.5 text-xs text-gray-600 line-clamp-2 leading-relaxed">
              {doctor.about}
            </p>
          )}
        </div>
      </div>

      <div className="p-5 pt-0">
        <button
          type="button"
          className="w-full rounded-xl bg-[#5f6fff] py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#4b58dd] group-hover:shadow-md cursor-pointer"
        >
          Book Consultation
        </button>
      </div>
    </div>
  )
}
