// pages/Home.jsx — a launcher so the demo opens on something intentional.
// Four role cards, each opening a surface (in a new tab for a clean side-by-side demo).

const SURFACES = [
  { href: '/waiter',  title: 'Waiter',  emoji: '🧑‍🍳', form: 'Phone',          accent: 'from-indigo-500 to-indigo-600',
    desc: 'Floor plan, take orders with modifiers, send to kitchen.' },
  { href: '/kds',     title: 'Kitchen Display', emoji: '🔥', form: 'Large screen', accent: 'from-orange-500 to-red-600',
    desc: 'Live ticket queue, ageing timers, touch-free bump.' },
  { href: '/cashier', title: 'Cashier', emoji: '💳', form: 'Tablet',          accent: 'from-emerald-500 to-emerald-600',
    desc: 'Pull checks, CGST+SGST, split bills, take payment, Z-report.' },
  { href: '/manager', title: 'Manager', emoji: '📊', form: 'Phone / web',     accent: 'from-violet-500 to-violet-600',
    desc: 'Live summary across outlets, approvals.' },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-gradient-to-r from-slate-800 to-slate-900 text-white">
        <div className="max-w-5xl mx-auto px-6 py-10">
          <h1 className="text-3xl font-extrabold tracking-tight">HotelPOS</h1>
          <p className="text-slate-300 mt-1">
            One connected POS · four real-time surfaces · Taj Hyderabad
          </p>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-8">
        <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-3">
          Open a surface
        </h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {SURFACES.map((s) => (
            <a key={s.href} href={s.href} target="_blank" rel="noreferrer"
              className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm
                         hover:shadow-md hover:-translate-y-0.5 transition">
              <div className="flex items-start gap-4">
                <div className={`text-3xl rounded-xl bg-gradient-to-br ${s.accent} w-14 h-14
                                 flex items-center justify-center shadow`}>{s.emoji}</div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-slate-900">{s.title}</h3>
                    <span className="text-xs text-slate-400">{s.form}</span>
                  </div>
                  <p className="text-sm text-slate-600 mt-1">{s.desc}</p>
                  <span className="inline-block mt-3 text-sm font-semibold text-indigo-600
                                   group-hover:translate-x-0.5 transition">Open →</span>
                </div>
              </div>
            </a>
          ))}
        </div>
        <p className="text-xs text-slate-400 mt-6">
          Tip: open Waiter, Kitchen and Cashier side by side to see live sync. Resize a window to
          simulate phone/tablet.
        </p>
      </div>
    </div>
  );
}
