// pages/Manager.jsx — live summary across both outlets + the approval queue.
import { useEffect, useState } from 'react';
import { get, patch } from '../lib/api';
import socket, { joinManyOutlets } from '../lib/socket';
import TopBar from '../components/TopBar';
import OutletCard from '../components/OutletCard';
import ApprovalQueue from '../components/ApprovalQueue';
import { getUser } from '../lib/auth';

export default function Manager() {
  const user = getUser();                        // logged-in manager
  const OUTLET_IDS = user.managedOutlets || [];  // her scope
  const MANAGER_ID = user.id;
  const [cards, setCards] = useState([]);
  const [approvals, setApprovals] = useState([]);
  const [lastUpdated, setLastUpdated] = useState(null);

  function loadSummary() {
    get(`/api/manager/summary?outletIds=${OUTLET_IDS.join(',')}`).then((data) => {
      setCards(data);
      setLastUpdated(new Date());
    });
  }
  function loadApprovals() {
    get(`/api/manager/approvals?outletIds=${OUTLET_IDS.join(',')}&status=pending`).then(setApprovals);
  }

  useEffect(() => {
    loadSummary();
    loadApprovals();
    // Join ALL managed outlet rooms → live across the chain (also persists on reconnect).
    joinManyOutlets(OUTLET_IDS);

    const onChange = () => loadSummary();
    const onApproval = () => loadApprovals();
    socket.on('order:new', onChange);
    socket.on('table:freed', onChange);
    socket.on('approval:new', onApproval);
    return () => {
      socket.off('order:new', onChange);
      socket.off('table:freed', onChange);
      socket.off('approval:new', onApproval);
    };
  }, []);

  async function decide(id, status) {
    await patch(`/api/manager/approvals/${id}`, { status, approvedBy: MANAGER_ID });
    loadApprovals();
    loadSummary(); // refresh totals (approved discount changes billed total)
  }

  // Dynamic outlet label derived from live data.
  const outletLabel = cards.length
    ? cards.map((c) => c.outlet).join(' & ')
    : 'All Outlets';

  // Aggregate headline numbers.
  const totalRevenue = cards.reduce((s, c) => s + c.revenue, 0);
  const totalOpen    = cards.reduce((s, c) => s + c.openTables, 0);

  return (
    <div className="min-h-screen bg-slate-50">
      <TopBar role="Manager" accent="bg-violet-600" outlet={outletLabel} />

      <div className="max-w-4xl mx-auto p-4">

        {/* Chain headline */}
        <div className="flex items-center justify-between mb-5 rounded-2xl bg-white border p-4 shadow-sm">
          <div>
            <p className="text-xs text-slate-500 uppercase tracking-wide mb-0.5">Chain tonight</p>
            <p className="text-3xl font-extrabold text-slate-800">
              ₹{totalRevenue.toFixed(0)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-slate-600 font-semibold">{totalOpen} open table{totalOpen !== 1 ? 's' : ''}</p>
            {lastUpdated && (
              <p className="text-xs text-slate-400 flex items-center gap-1 justify-end mt-1">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                Live · {lastUpdated.toLocaleTimeString()}
              </p>
            )}
          </div>
        </div>

        {/* Pending approvals — shown prominently at the top */}
        {approvals.length > 0 && (
          <ApprovalQueue approvals={approvals} onDecide={decide} />
        )}

        <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-3">
          Outlets ({cards.length})
        </h2>
        {/* Side-by-side grid — 1 col on phone, 2 col on tablet/desktop */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
          {cards.map((c) => <OutletCard key={c.outletId} c={c} />)}
        </div>

        {cards.length === 0 && (
          <div className="text-center text-slate-400 mt-16">
            <div className="text-4xl mb-2">📊</div>
            <p>Loading outlet data…</p>
          </div>
        )}
      </div>
    </div>
  );
}
