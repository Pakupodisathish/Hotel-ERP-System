// pages/Cashier.jsx — open tables → check → split/pay → receipt.
import { useEffect, useRef, useState } from 'react';
import { get, post } from '../lib/api';
import socket, { joinOutlet } from '../lib/socket';
import CheckView from '../components/CheckView';
import SplitModal from '../components/SplitModal';
import Receipt from '../components/Receipt';
import TopBar from '../components/TopBar';
import { getUser } from '../lib/auth';

// Even split that absorbs rounding on the last share (sum is exact to the paisa).
function evenShares(total, n) {
  const per = Math.round((total / n) * 100) / 100;
  const shares = Array(n).fill(per);
  shares[n - 1] = Math.round((total - per * (n - 1)) * 100) / 100;
  return shares;
}

export default function Cashier() {
  const user = getUser();
  const OUTLET_ID = user.outletId;
  const [openTables, setOpenTables] = useState([]);
  const [check, setCheck] = useState(null);
  const [splitting, setSplitting] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [zrep, setZrep] = useState(null);
  const [paying, setPaying] = useState(false);
  const [discountAmt, setDiscountAmt] = useState('');
  const [discountStatus, setDiscountStatus] = useState(null);
  const openOrderRef = useRef(null);
  const zrepOpenRef  = useRef(false);  // track if Z-report panel is visible

  function loadOpen() {
    get(`/api/cashier/outlet/${OUTLET_ID}/open-tables`).then(setOpenTables);
  }

  function loadZreport() {
    get(`/api/cashier/outlet/${OUTLET_ID}/zreport`).then((data) => {
      setZrep(data);
      zrepOpenRef.current = true;
    });
  }

  function closeZreport() {
    setZrep(null);
    zrepOpenRef.current = false;
  }

  async function refetchCheck(orderId) {
    setCheck(await get(`/api/cashier/orders/${orderId}/check`));
  }

  useEffect(() => {
    loadOpen();
    joinOutlet(OUTLET_ID);
    const refresh = () => {
      loadOpen();
      // If the Z-report panel is open, refresh it live so totals stay current.
      if (zrepOpenRef.current) {
        get(`/api/cashier/outlet/${OUTLET_ID}/zreport`).then(setZrep);
      }
    };
    const onApprovalResolved = ({ orderId, status }) => {
      if (openOrderRef.current && Number(orderId) === Number(openOrderRef.current)) {
        setDiscountStatus(status);
        refetchCheck(openOrderRef.current);
      }
    };
    socket.on('order:new', refresh);
    socket.on('table:freed', refresh);
    socket.on('approval:resolved', onApprovalResolved);
    return () => {
      socket.off('order:new', refresh);
      socket.off('table:freed', refresh);
      socket.off('approval:resolved', onApprovalResolved);
    };
  }, []);

  async function openCheck(orderId) {
    setReceipt(null);
    setDiscountStatus(null);
    openOrderRef.current = orderId;
    setCheck(await get(`/api/cashier/orders/${orderId}/check`));
  }

  async function payFull(method) {
    if (paying) return;
    setPaying(true);
    try {
      const r = await post(`/api/cashier/orders/${check.orderId}/pay`, {
        method, amount: check.balance, splitGroup: 1,
      });
      finishPayment(r);
    } finally {
      setPaying(false);
    }
  }

  async function paySplit(n, method) {
    if (paying) return;
    setPaying(true);
    try {
      const shares = evenShares(check.total, n);
      let r;
      for (let i = 0; i < n; i++) {
        r = await post(`/api/cashier/orders/${check.orderId}/pay`, {
          method, amount: shares[i], splitGroup: i + 1,
        });
      }
      setSplitting(false);
      finishPayment(r);
    } finally {
      setPaying(false);
    }
  }

  function finishPayment(r) {
    setReceipt(r.receipt);
    setCheck(null);
    openOrderRef.current = null;
    loadOpen();
  }


  async function requestDiscount() {
    const amount = Number(discountAmt);
    if (!amount || amount <= 0) return alert('Enter a discount amount first.');
    if (amount > check.subtotal) return alert('Discount cannot exceed the subtotal.');
    await post(`/api/cashier/orders/${check.orderId}/request-discount`, {
      amount, outletId: OUTLET_ID, requestedBy: user.id,
    });
    setDiscountAmt('');
    setDiscountStatus('pending');
  }

  // ---------- Receipt view ----------
  if (receipt) return <Receipt receipt={receipt} onDone={() => setReceipt(null)} />;

  // ---------- Check view ----------
  if (check) return (
    <div className="min-h-screen bg-slate-50 pb-8">
      <TopBar role="Cashier" accent="bg-emerald-700" outlet={user.outletName} right={
        <button onClick={() => { setCheck(null); openOrderRef.current = null; }}
          className="text-sm bg-white/20 rounded-full px-3 py-1">
          ← Tables
        </button>
      } />
      <div className="max-w-lg mx-auto p-4 space-y-3">
        <CheckView check={check} />

        {/* Discount request section */}
        {discountStatus === 'pending' ? (
          <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 text-center">
            <p className="text-amber-700 font-semibold">⏳ Discount requested</p>
            <p className="text-sm text-amber-600 mt-0.5">Waiting for manager approval…</p>
          </div>
        ) : discountStatus === 'approved' ? (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-300 p-4 text-center">
            <p className="text-emerald-700 font-bold">✓ Discount approved — applied to bill</p>
          </div>
        ) : discountStatus === 'rejected' ? (
          <div className="space-y-2">
            <div className="rounded-2xl bg-red-50 border border-red-300 p-4 text-center">
              <p className="text-red-700 font-semibold">✕ Discount rejected by manager</p>
            </div>
            <button onClick={() => setDiscountStatus(null)}
              className="w-full py-2 text-sm text-slate-500 hover:text-slate-700 transition">
              Request a different discount
            </button>
          </div>
        ) : (
          <div className="flex gap-2">
            <input
              type="number" min="1" value={discountAmt}
              onChange={(e) => setDiscountAmt(e.target.value)}
              placeholder="Discount ₹"
              className="w-28 rounded-xl border border-slate-300 px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
            <button onClick={requestDiscount}
              className="flex-1 py-3 rounded-xl border border-amber-400 text-amber-700 font-semibold text-sm
                         hover:bg-amber-50 active:scale-[0.99] transition">
              Request discount (needs manager)
            </button>
          </div>
        )}

        {/* Payment buttons */}
        <div>
          <p className="text-xs text-slate-500 mb-2">Pay full amount (₹{check.balance.toFixed(2)})</p>
          <div className="flex gap-2">
            {[
              { id: 'cash', label: 'Cash',  color: 'bg-green-600 hover:bg-green-700' },
              { id: 'card', label: 'Card',  color: 'bg-blue-600 hover:bg-blue-700' },
              { id: 'upi',  label: 'UPI',   color: 'bg-purple-600 hover:bg-purple-700' },
            ].map((m) => (
              <button key={m.id} onClick={() => payFull(m.id)} disabled={paying}
                className={`flex-1 py-4 rounded-xl text-white font-bold text-sm
                           ${m.color} active:scale-[0.99] transition disabled:opacity-50`}>
                {paying ? '…' : m.label}
              </button>
            ))}
          </div>
        </div>

        <button onClick={() => setSplitting(true)}
          className="w-full py-3 rounded-xl border-2 border-slate-300 text-slate-700 font-semibold
                     hover:border-slate-400 hover:bg-slate-50 active:scale-[0.99] transition">
          👥 Split bill between guests
        </button>
      </div>

      {splitting && (
        <SplitModal total={check.total} onSplit={paySplit} onClose={() => setSplitting(false)} />
      )}
    </div>
  );

  // ---------- Open tables list ----------
  return (
    <div className="min-h-screen bg-slate-50">
      <TopBar role="Cashier" accent="bg-emerald-700" outlet={user.outletName} right={
        <button onClick={loadZreport}
          className="text-sm bg-white/20 hover:bg-white/30 rounded-full px-3 py-1 transition">
          📋 Z-report
        </button>
      } />
      <div className="max-w-lg mx-auto p-4">

        {/* Z-report panel */}
        {zrep && (
          <div className="mb-5 rounded-2xl border bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-slate-800">Z-Report</h3>
              <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${
                zrep.reconciled ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
              }`}>
                {zrep.reconciled ? '✓ Reconciled' : '⚠ Mismatch'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 mb-3">
              {[
                { label: 'Cash', v: zrep.byMethod.cash, color: 'bg-green-50 text-green-700 border border-green-200' },
                { label: 'Card', v: zrep.byMethod.card, color: 'bg-blue-50 text-blue-700 border border-blue-200' },
                { label: 'UPI',  v: zrep.byMethod.upi,  color: 'bg-purple-50 text-purple-700 border border-purple-200' },
              ].map(({ label, v, color }) => (
                <div key={label} className={`rounded-xl p-2.5 text-center ${color}`}>
                  <div className="text-sm font-extrabold">₹{v.toFixed(0)}</div>
                  <div className="text-xs font-medium mt-0.5">{label}</div>
                </div>
              ))}
            </div>
            <div className="flex justify-between text-sm text-slate-600 pt-2 border-t">
              <span>{zrep.orderCount} orders · Collected ₹{zrep.collected.toFixed(2)}</span>
              <span>Billed ₹{zrep.billed.toFixed(2)}</span>
            </div>
            <button onClick={closeZreport}
              className="w-full mt-3 text-xs text-slate-400 hover:text-slate-600 transition">
              Close
            </button>
          </div>
        )}

        <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-3">
          Open tables ({openTables.length})
        </h2>

        {openTables.length === 0 ? (
          <div className="text-center text-slate-400 mt-16">
            <div className="text-4xl mb-2">🎉</div>
            <p className="font-semibold">All clear — no open tables</p>
            <p className="text-sm mt-1">Run the Z-report to close the night.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {openTables.map((t) => (
              <button key={t.orderId} onClick={() => openCheck(t.orderId)}
                className="flex justify-between items-center p-4 rounded-2xl border bg-white shadow-sm
                           hover:shadow-md hover:border-emerald-300 active:scale-[0.99] transition">
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-700 font-bold">
                    {t.table?.replace(/\D/g, '') || '?'}
                  </span>
                  <span className="font-bold text-slate-800">{t.table}</span>
                </div>
                <span className="text-sm text-slate-500 font-medium">View check →</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
