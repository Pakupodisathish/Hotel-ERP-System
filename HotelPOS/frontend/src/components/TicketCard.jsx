// components/TicketCard.jsx — one kitchen ticket.
// Big text (readable from 2 m). Colour escalates with age. Large touch-free BUMP.

import { nextStatus } from '../lib/useAging';

// Returns age in minutes + matching style.
function ageInfo(firedAt) {
  const mins = (Date.now() - new Date(firedAt)) / 60000;
  if (mins > 10) return { mins: Math.floor(mins), cls: 'bg-red-950 border-red-500', badge: 'bg-red-500 text-white animate-pulse', label: 'URGENT' };
  if (mins > 5)  return { mins: Math.floor(mins), cls: 'bg-amber-950 border-amber-500', badge: 'bg-amber-500 text-white', label: 'WAITING' };
  return         { mins: Math.floor(mins), cls: 'bg-gray-800 border-green-500', badge: 'bg-green-600 text-white', label: 'NEW' };
}

const STATUS_LABEL = { new: 'NEW', preparing: 'PREPARING', ready: 'READY ✓' };

export default function TicketCard({ ticket, onBump }) {
  const { mins, cls, badge, label } = ageInfo(ticket.fired_at);
  const next = nextStatus(ticket.status);

  return (
    <div className={`rounded-2xl border-2 p-4 flex flex-col gap-3 ${cls}`}>
      {/* Header row: table + age badge */}
      <div className="flex justify-between items-start">
        <span className="text-4xl font-black text-white tracking-tight">{ticket.table}</span>
        <div className="flex flex-col items-end gap-1">
          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${badge}`}>{label}</span>
          <span className="text-gray-400 text-sm font-mono">{mins}m</span>
        </div>
      </div>

      {/* Dish name */}
      <div>
        <div className="text-2xl font-bold text-white">
          {ticket.qty}× {ticket.name}
        </div>

        {/* Modifiers */}
        {ticket.modifiers?.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {ticket.modifiers.map((m) => (
              <span key={m.name} className="text-xs bg-gray-700 text-gray-200 px-2 py-0.5 rounded-full">
                {m.name}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Current status pill */}
      <div className="text-sm font-bold text-gray-400 tracking-widest uppercase">
        {STATUS_LABEL[ticket.status] || ticket.status}
      </div>

      {/* Big full-width BUMP target — operable from distance (touch-free). */}
      <button
        onClick={() => onBump(ticket)}
        className={`w-full py-5 text-xl font-black rounded-xl transition active:scale-95
          ${next
            ? 'bg-white text-gray-900 hover:bg-gray-100'
            : 'bg-gray-600 text-gray-400 cursor-default'
          }`}
      >
        {next ? `BUMP → ${next.toUpperCase()}` : 'DONE'}
      </button>
    </div>
  );
}
