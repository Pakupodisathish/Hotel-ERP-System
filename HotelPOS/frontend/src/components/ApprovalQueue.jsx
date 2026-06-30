// components/ApprovalQueue.jsx — pending discount/refund requests for the manager.
// Shown at the top of the dashboard when any are pending.

export default function ApprovalQueue({ approvals, onDecide }) {
  return (
    <div className="mb-5">
      <div className="flex items-center gap-2 mb-3">
        <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
        <h2 className="text-sm font-bold text-amber-700 uppercase tracking-wide">
          Action needed — {approvals.length} pending approval{approvals.length !== 1 ? 's' : ''}
        </h2>
      </div>
      <div className="flex flex-col gap-2">
        {approvals.map((a) => (
          <div key={a.id} className="rounded-2xl border border-amber-300 bg-amber-50 p-4 shadow-sm">
            <div className="flex justify-between items-start mb-3">
              <div>
                <span className="font-bold text-slate-800 capitalize">{a.type}</span>
                <span className="text-slate-600"> · </span>
                <span className="font-bold text-amber-700 text-lg">₹{Number(a.amount).toFixed(2)}</span>
              </div>
              <span className="text-xs text-slate-400 bg-white border rounded-full px-2 py-0.5">
                Order #{a.order_id}
              </span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => onDecide(a.id, 'approved')}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold
                           hover:bg-emerald-700 active:scale-[0.99] transition"
              >
                ✓ Approve
              </button>
              <button
                onClick={() => onDecide(a.id, 'rejected')}
                className="flex-1 py-2.5 rounded-xl bg-red-600 text-white text-sm font-bold
                           hover:bg-red-700 active:scale-[0.99] transition"
              >
                ✕ Reject
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
