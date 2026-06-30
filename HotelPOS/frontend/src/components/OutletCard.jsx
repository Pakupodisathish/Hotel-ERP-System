// components/OutletCard.jsx — one outlet's live summary on the manager dashboard.

const Stat = ({ label, value, accent }) => (
  <div className={`rounded-xl px-3 py-2.5 text-center ${accent || 'bg-slate-50'}`}>
    <div className="text-xl font-extrabold text-slate-800">{value}</div>
    <div className="text-xs text-slate-500 mt-0.5">{label}</div>
  </div>
);

// Clean payment pill — no emoji, just label + amount in a neat badge.
const PayPill = ({ label, amount, color }) => (
  <div className={`flex-1 rounded-lg px-2 py-1.5 text-center border ${color}`}>
    <div className="text-xs font-semibold">{label}</div>
    <div className="text-sm font-bold mt-0.5">₹{Number(amount).toFixed(0)}</div>
  </div>
);

export default function OutletCard({ c }) {
  return (
    <div className="rounded-2xl border bg-white p-4 shadow-sm hover:shadow-md transition h-full">

      {/* Outlet name + reconcile badge */}
      <div className="flex justify-between items-start mb-3">
        <h3 className="font-bold text-base text-slate-900 leading-tight">{c.outlet}</h3>
        <span className={`text-xs px-2 py-0.5 rounded-full font-semibold flex-shrink-0 ml-2 ${
          c.reconciled
            ? 'bg-emerald-100 text-emerald-700'
            : 'bg-red-100 text-red-700'
        }`}>
          {c.reconciled ? '✓ Reconciled' : '⚠ Mismatch'}
        </span>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-1.5 mb-3">
        <Stat label="Revenue" value={`₹${c.revenue.toFixed(0)}`} accent="bg-violet-50" />
        <Stat label="Orders"  value={c.orderCount} />
        <Stat label="Open"    value={c.openTables} accent={c.openTables > 0 ? 'bg-amber-50' : ''} />
      </div>

      {/* Top items */}
      {c.topItems.length > 0 && (
        <div className="mb-3">
          <p className="text-xs text-slate-400 uppercase tracking-wide mb-1.5">Top items</p>
          <div className="space-y-1">
            {c.topItems.slice(0, 3).map((t, idx) => (
              <div key={t.name} className="flex justify-between items-center text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-400 w-3">{idx + 1}.</span>
                  <span className="text-slate-700 truncate">{t.name}</span>
                </div>
                <span className="text-slate-400 flex-shrink-0 ml-1">×{t.qty}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Payment method breakdown — clean pills, no emojis */}
      <div className="pt-3 border-t flex gap-2">
        <PayPill label="Cash" amount={c.byMethod.cash} color="border-green-200 text-green-700 bg-green-50" />
        <PayPill label="Card" amount={c.byMethod.card} color="border-blue-200 text-blue-700 bg-blue-50" />
        <PayPill label="UPI"  amount={c.byMethod.upi}  color="border-purple-200 text-purple-700 bg-purple-50" />
      </div>
    </div>
  );
}
