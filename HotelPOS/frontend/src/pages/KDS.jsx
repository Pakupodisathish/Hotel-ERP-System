// pages/KDS.jsx — the Kitchen Display board.
// Loads open tickets, receives new ones live, ages them, and bumps them.

import { useEffect, useState } from 'react';
import { get, patch } from '../lib/api';
import socket, { joinOutlet } from '../lib/socket';
import { useTick, nextStatus } from '../lib/useAging';
import TicketCard from '../components/TicketCard';
import TopBar from '../components/TopBar';
import { getUser } from '../lib/auth';

export default function KDS() {
  const user = getUser();            // logged-in chef
  const OUTLET_ID = user.outletId;   // this KDS belongs to the chef's outlet
  useTick();                         // re-render every second so tickets age on their own
  const [tickets, setTickets] = useState([]);
  const [connected, setConnected] = useState(true);

  useEffect(() => {
    // Way 1: load tickets already open when the screen opens.
    get(`/api/order-items/outlet/${OUTLET_ID}/tickets`).then(setTickets);

    // Way 2: join the room and receive new orders + status changes live.
    joinOutlet(OUTLET_ID);

    // Track connection for status badge.
    const onDisconnect = () => setConnected(false);
    const onConnect    = () => setConnected(true);
    socket.on('disconnect', onDisconnect);
    socket.on('connect', onConnect);

    // A new order arrived → turn its items into tickets and add them.
    const onNew = (order) => {
      const newTickets = order.OrderItems.map((it) => ({
        id: it.id,
        status: it.status,
        qty: it.qty,
        modifiers: it.modifiers || [],
        fired_at: it.fired_at,
        name: it.MenuItem?.name || 'Item',
        table: order.DiningTable?.label || '',
      }));
      setTickets((prev) => [...prev, ...newTickets]);
    };

    // A status changed (from any bump) → update that ticket, drop it if completed.
    const onStatus = ({ orderItemId, status }) => {
      setTickets((prev) =>
        prev
          .map((t) => (t.id === orderItemId ? { ...t, status } : t))
          .filter((t) => t.status !== 'completed')
      );
    };

    socket.on('order:new', onNew);
    socket.on('item:status', onStatus);
    return () => {
      socket.off('order:new', onNew);
      socket.off('item:status', onStatus);
      socket.off('disconnect', onDisconnect);
      socket.off('connect', onConnect);
    };
  }, []);

  // Bump = compute next status, PATCH it. The item:status event updates the screen.
  async function bump(ticket) {
    const status = nextStatus(ticket.status);
    if (!status) return;
    await patch(`/api/order-items/${ticket.id}`, { status });
  }

  const preparing = tickets.filter((t) => t.status === 'preparing').length;
  const newCount  = tickets.filter((t) => t.status === 'new').length;

  return (
    <div className="min-h-screen bg-gray-900">
      <TopBar role="KDS" accent="bg-gray-800" outlet={user.outletName} />

      {/* Status strip */}
      <div className="bg-gray-800 border-b border-gray-700 px-6 py-2 flex items-center gap-4">
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${connected ? 'bg-green-400 animate-pulse' : 'bg-red-500'}`} />
          <span className="text-xs text-gray-400">{connected ? 'Live' : 'Reconnecting…'}</span>
        </div>
        <span className="text-gray-600">|</span>
        <span className="text-xs text-gray-400">
          {tickets.length} ticket{tickets.length !== 1 ? 's' : ''}
          {newCount > 0 && <span className="ml-2 text-blue-400 font-semibold">{newCount} new</span>}
          {preparing > 0 && <span className="ml-2 text-amber-400 font-semibold">{preparing} preparing</span>}
        </span>
      </div>

      <div className="p-4">
        {tickets.length === 0 ? (
          <div className="flex flex-col items-center justify-center mt-32 text-gray-600">
            <div className="text-5xl mb-4">🍽️</div>
            <p className="text-xl font-semibold">No active tickets</p>
            <p className="text-sm mt-1">Waiting for orders…</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
            {tickets.map((t) => (
              <TicketCard key={t.id} ticket={t} onBump={bump} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
