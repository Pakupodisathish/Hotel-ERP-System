// components/TopBar.jsx — shared header: brand, role, outlet, logged-in user + logout.
import { getUser, logout } from '../lib/auth';

export default function TopBar({ role, outlet = 'Rooftop Bar', accent = 'bg-indigo-600', right }) {
  const user = getUser();
  return (
    <header className={`${accent} text-white`}>
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="font-extrabold tracking-tight text-lg">HotelPOS</span>
          <span className="opacity-50">/</span>
          <span className="font-semibold">{role}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm bg-white/20 rounded-full px-3 py-1">{outlet}</span>
          {right}
          {user && (
            <>
              <span className="text-sm hidden sm:inline opacity-90">{user.name}</span>
              <button onClick={logout}
                className="text-sm bg-white/20 hover:bg-white/30 rounded-full px-3 py-1">
                Logout
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
