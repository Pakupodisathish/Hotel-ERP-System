// components/FloorPlan.jsx — grid of table tiles, coloured by status.
// Big tap targets (phone form factor). Tap a tile to open it for ordering.

const STATUS_CONFIG = {
  free:     { cls: 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100', dot: 'bg-emerald-400' },
  occupied: { cls: 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100',         dot: 'bg-amber-400' },
  sent:     { cls: 'bg-blue-50 border-blue-300 text-blue-800 hover:bg-blue-100',             dot: 'bg-blue-400' },
  paid:     { cls: 'bg-slate-50 border-slate-300 text-slate-500 hover:bg-slate-100',         dot: 'bg-slate-400' },
};

const STATUS_LABEL = { free: 'Free', occupied: 'Open', sent: 'At Kitchen', paid: 'Paid' };

export default function FloorPlan({ tables, onOpen }) {
  const groups = {
    free: tables.filter((t) => t.status === 'free'),
    active: tables.filter((t) => ['occupied', 'sent'].includes(t.status)),
    paid: tables.filter((t) => t.status === 'paid'),
  };

  return (
    <div className="space-y-4">
      {/* Active tables first */}
      {groups.active.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">
            Active ({groups.active.length})
          </p>
          <div className="grid grid-cols-3 gap-3">
            {groups.active.map((t) => <TableTile key={t.id} t={t} onOpen={onOpen} />)}
          </div>
        </div>
      )}
      {/* Free tables */}
      {groups.free.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">
            Free ({groups.free.length})
          </p>
          <div className="grid grid-cols-3 gap-3">
            {groups.free.map((t) => <TableTile key={t.id} t={t} onOpen={onOpen} />)}
          </div>
        </div>
      )}
      {/* Paid tables */}
      {groups.paid.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">
            Paid ({groups.paid.length})
          </p>
          <div className="grid grid-cols-3 gap-3">
            {groups.paid.map((t) => <TableTile key={t.id} t={t} onOpen={onOpen} />)}
          </div>
        </div>
      )}
    </div>
  );
}

function TableTile({ t, onOpen }) {
  const cfg = STATUS_CONFIG[t.status] || STATUS_CONFIG.free;
  return (
    <button
      key={t.id}
      onClick={() => onOpen(t)}
      className={`rounded-2xl border-2 p-4 flex flex-col items-center gap-1 active:scale-95 transition shadow-sm ${cfg.cls}`}
    >
      <span className="text-2xl font-extrabold">{t.label}</span>
      <div className="flex items-center gap-1.5">
        <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
        <span className="text-xs font-medium">{STATUS_LABEL[t.status] || t.status}</span>
      </div>
    </button>
  );
}
