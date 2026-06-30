// components/CheckView.jsx — the itemised bill with CGST/SGST/total.

const Row = ({ label, v, accent }) => (
  <div className={`flex justify-between text-sm ${accent || 'text-slate-600'}`}>
    <span>{label}</span><span>₹{v.toFixed(2)}</span>
  </div>
);

export default function CheckView({ check }) {
  return (
    <div className="rounded-2xl border bg-white shadow-sm overflow-hidden">
      {/* Table header */}
      <div className="bg-slate-800 text-white px-4 py-3">
        <h2 className="text-lg font-bold">Table {check.table}</h2>
        <p className="text-slate-400 text-xs">{check.items.length} item{check.items.length !== 1 ? 's' : ''}</p>
      </div>

      {/* Line items */}
      <div className="divide-y divide-slate-100">
        {check.items.map((i) => (
          <div key={i.id} className="flex justify-between items-start px-4 py-2.5 text-sm">
            <div>
              <span className="text-slate-800 font-medium">{i.qty}× {i.name}</span>
              {i.modifiers?.length > 0 && (
                <div className="flex gap-1 mt-1 flex-wrap">
                  {i.modifiers.map((m) => (
                    <span key={m.name} className="text-xs bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">
                      {m.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <span className="text-slate-700 font-medium ml-4">₹{i.lineTotal.toFixed(2)}</span>
          </div>
        ))}
      </div>

      {/* Tax + totals */}
      <div className="bg-slate-50 px-4 py-3 space-y-1.5 border-t">
        <Row label="Subtotal" v={check.subtotal} />
        <Row label="CGST (2.5%)" v={check.cgst} />
        <Row label="SGST (2.5%)" v={check.sgst} />
        {check.discount > 0 && (
          <div className="flex justify-between text-sm text-emerald-600 font-semibold">
            <span>Discount (manager approved)</span>
            <span>−₹{check.discount.toFixed(2)}</span>
          </div>
        )}
        <div className="pt-2 border-t flex justify-between font-extrabold text-lg text-slate-900">
          <span>TOTAL</span><span>₹{check.total.toFixed(2)}</span>
        </div>
        {check.paid > 0 && (
          <div className="flex justify-between text-sm text-slate-500">
            <span>Paid so far</span><span>₹{check.paid.toFixed(2)}</span>
          </div>
        )}
        {check.balance > 0 && (
          <div className="flex justify-between text-sm font-bold text-amber-600">
            <span>Balance due</span><span>₹{check.balance.toFixed(2)}</span>
          </div>
        )}
      </div>
    </div>
  );
}
