// components/Receipt.jsx — shown after a bill is fully paid.
export default function Receipt({ receipt, onDone }) {
  const now = new Date();
  const dateStr = now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="min-h-screen bg-slate-50 flex items-start justify-center pt-8 p-4">
      <div className="w-full max-w-sm">
        {/* Receipt card */}
        <div className="rounded-2xl border bg-white shadow-lg overflow-hidden">
          {/* Header */}
          <div className="bg-emerald-600 text-white px-5 pt-5 pb-4">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-2xl">✓</span>
              <span className="text-xl font-extrabold tracking-tight">PAID</span>
            </div>
            <p className="text-emerald-100 text-sm">Table {receipt.table}</p>
            <p className="text-emerald-200 text-xs mt-1">{dateStr} · {timeStr}</p>
          </div>

          {/* Line items */}
          <div className="px-5 py-4 space-y-1.5 border-b">
            {receipt.items.map((i) => (
              <div key={i.id} className="flex justify-between text-sm">
                <span className="text-slate-700">
                  {i.qty}× {i.name}
                  {i.modifiers?.length > 0 && (
                    <span className="text-slate-400 text-xs ml-1">
                      ({i.modifiers.map((m) => m.name).join(', ')})
                    </span>
                  )}
                </span>
                <span className="text-slate-800 font-medium">₹{i.lineTotal.toFixed(2)}</span>
              </div>
            ))}
          </div>

          {/* Tax breakdown */}
          <div className="px-5 py-3 space-y-1 border-b bg-slate-50">
            <div className="flex justify-between text-sm text-slate-500">
              <span>Subtotal</span><span>₹{receipt.subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm text-slate-500">
              <span>CGST (2.5%)</span><span>₹{receipt.cgst.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm text-slate-500">
              <span>SGST (2.5%)</span><span>₹{receipt.sgst.toFixed(2)}</span>
            </div>
            {receipt.discount > 0 && (
              <div className="flex justify-between text-sm text-emerald-600 font-medium">
                <span>Discount</span><span>−₹{receipt.discount.toFixed(2)}</span>
              </div>
            )}
          </div>

          {/* Total */}
          <div className="px-5 py-4">
            <div className="flex justify-between text-lg font-extrabold text-slate-900">
              <span>TOTAL</span><span>₹{receipt.total.toFixed(2)}</span>
            </div>
            <p className="text-xs text-slate-400 mt-2 text-center">Thank you · HotelPOS · Taj Hyderabad</p>
          </div>
        </div>

        <button
          onClick={onDone}
          className="mt-4 w-full py-3 rounded-xl bg-slate-800 text-white font-bold
                     hover:bg-slate-700 active:scale-[0.99] transition"
        >
          Done ← Back to tables
        </button>
      </div>
    </div>
  );
}
