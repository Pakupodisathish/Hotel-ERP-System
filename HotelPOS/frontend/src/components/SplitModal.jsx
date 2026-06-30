// components/SplitModal.jsx — choose number of guests + method, then even-split.
import { useState } from 'react';

export default function SplitModal({ total, onSplit, onClose }) {
  const [n, setN] = useState(2);
  const per = Math.round((total / n) * 100) / 100;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl">
        <h3 className="font-extrabold text-lg mb-1">Split Bill</h3>
        <p className="text-slate-500 text-sm mb-5">Total: <strong>₹{total.toFixed(2)}</strong></p>

        {/* Guest counter */}
        <div className="flex items-center justify-between bg-slate-50 rounded-xl p-4 mb-4">
          <button
            onClick={() => setN(Math.max(2, n - 1))}
            className="w-10 h-10 rounded-full border-2 border-slate-200 flex items-center justify-center
                       text-xl font-bold text-slate-600 hover:bg-slate-200 active:scale-95 transition"
          >
            −
          </button>
          <div className="text-center">
            <p className="text-3xl font-black text-slate-900">{n}</p>
            <p className="text-xs text-slate-500">guests</p>
          </div>
          <button
            onClick={() => setN(n + 1)}
            className="w-10 h-10 rounded-full border-2 border-slate-200 flex items-center justify-center
                       text-xl font-bold text-slate-600 hover:bg-slate-200 active:scale-95 transition"
          >
            +
          </button>
        </div>

        <p className="text-center text-emerald-700 font-bold text-lg mb-5">
          ≈ ₹{per.toFixed(2)} <span className="text-sm font-normal text-slate-500">each</span>
        </p>

        <p className="text-xs text-slate-400 text-center mb-3">Pay by</p>
        <div className="flex gap-2 mb-4">
          {[
            { id: 'cash', label: 'Cash',  color: 'bg-green-600 hover:bg-green-700' },
            { id: 'card', label: 'Card',  color: 'bg-blue-600 hover:bg-blue-700' },
            { id: 'upi',  label: 'UPI',   color: 'bg-purple-600 hover:bg-purple-700' },
          ].map((m) => (
            <button key={m.id} onClick={() => onSplit(n, m.id)}
              className={`flex-1 py-3 rounded-xl text-white font-bold
                         ${m.color} active:scale-[0.99] transition text-sm`}>
              {m.label}
            </button>
          ))}
        </div>

        <button onClick={onClose}
          className="w-full py-2 text-slate-500 text-sm hover:text-slate-700 transition">
          Cancel
        </button>
      </div>
    </div>
  );
}
