// pages/Login.jsx — fake-auth login: pick a seeded user → land on their surface.
import { useEffect, useState } from 'react';
import { get, post } from '../lib/api';
import { setUser, ROLE_HOME } from '../lib/auth';

const ROLE_CONFIG = {
  waiter:  { emoji: '🧑‍🍳', accent: 'from-indigo-500 to-indigo-700',  bg: 'bg-indigo-50',  text: 'text-indigo-700',  desc: 'Floor plan, orders, modifiers' },
  chef:    { emoji: '🔥',   accent: 'from-orange-500 to-red-600',    bg: 'bg-orange-50',  text: 'text-orange-700',  desc: 'Live tickets, bump, kitchen display' },
  cashier: { emoji: '💳',   accent: 'from-emerald-500 to-emerald-700', bg: 'bg-emerald-50', text: 'text-emerald-700', desc: 'Bills, split, payment, Z-report' },
  manager: { emoji: '📊',   accent: 'from-violet-500 to-violet-700',  bg: 'bg-violet-50',  text: 'text-violet-700',  desc: 'Cross-outlet live view, approvals' },
};

export default function Login() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(null);

  useEffect(() => { get('/api/auth/users').then(setUsers); }, []);

  async function login(userId, role) {
    setLoading(userId);
    try {
      const identity = await post('/api/auth/login', { userId });
      setUser(identity);
      window.location.href = ROLE_HOME[role];
    } finally {
      setLoading(null);
    }
  }

  // Group by role for better visual hierarchy.
  const byRole = {};
  users.forEach((u) => {
    if (!byRole[u.role]) byRole[u.role] = [];
    byRole[u.role].push(u);
  });

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Hero header */}
      <div className="bg-gradient-to-br from-slate-800 via-slate-900 to-slate-800 text-white">
        <div className="max-w-2xl mx-auto px-6 py-10">
          <div className="flex items-center gap-3 mb-2">
            <span className="text-3xl">🏨</span>
            <h1 className="text-3xl font-black tracking-tight">HotelPOS</h1>
          </div>
          <p className="text-slate-400">
            One connected POS · four surfaces · Taj Hyderabad
          </p>
          <div className="flex gap-2 mt-3">
            {['Waiter', 'Kitchen', 'Cashier', 'Manager'].map((s) => (
              <span key={s} className="text-xs bg-white/10 rounded-full px-3 py-1 text-slate-300">{s}</span>
            ))}
          </div>
        </div>
      </div>

      {/* User picker */}
      <div className="max-w-2xl mx-auto px-6 py-8">
        <p className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-5">
          Sign in as →
        </p>

        <div className="space-y-6">
          {Object.entries(byRole).map(([role, roleUsers]) => {
            const cfg = ROLE_CONFIG[role] || {};
            return (
              <div key={role}>
                <p className={`text-xs font-bold uppercase tracking-widest mb-2 ${cfg.text || 'text-slate-500'}`}>
                  {role}
                </p>
                <div className="grid sm:grid-cols-2 gap-3">
                  {roleUsers.map((u) => (
                    <button
                      key={u.id}
                      onClick={() => login(u.id, u.role)}
                      disabled={loading === u.id}
                      className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white
                                 p-4 text-left shadow-sm hover:shadow-md hover:-translate-y-0.5
                                 active:scale-[0.99] transition disabled:opacity-60 disabled:cursor-wait"
                    >
                      <div className={`text-2xl rounded-xl bg-gradient-to-br ${cfg.accent}
                                      w-12 h-12 flex items-center justify-center shadow flex-shrink-0`}>
                        {loading === u.id
                          ? <span className="inline-block w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                          : cfg.emoji}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900">{u.name}</div>
                        <div className="text-xs text-slate-500 truncate">
                          {u.outletName || 'All outlets'} · {cfg.desc}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <p className="text-xs text-slate-400 mt-8 text-center">
          💡 Tip: open Waiter + Kitchen + Cashier in separate tabs to see live real-time sync.
        </p>
      </div>
    </div>
  );
}
