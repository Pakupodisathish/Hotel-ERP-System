// components/MenuPad.jsx — the outlet's menu as big tappable rows.
// Tapping a dish adds it to the cart (1 tap). Modifiers are picked per cart line.

export default function MenuPad({ menu, onAdd }) {
  // Group by category for cleaner scanning.
  const categories = [...new Set(menu.map((m) => m.category || 'Other'))];

  return (
    <div className="space-y-4">
      {categories.map((cat) => (
        <div key={cat}>
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">{cat}</p>
          <div className="flex flex-col gap-2">
            {menu
              .filter((item) => (item.category || 'Other') === cat)
              .map((item) => (
                <button
                  key={item.id}
                  onClick={() => onAdd(item)}
                  disabled={!item.is_available}
                  className="flex justify-between items-center rounded-xl border border-slate-200
                             bg-white p-3.5 text-left shadow-sm
                             hover:border-indigo-300 hover:shadow-md
                             active:scale-[0.99] transition
                             disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <div>
                    <div className="font-semibold text-slate-900">{item.name}</div>
                    {!item.is_available && (
                      <div className="text-xs text-red-500 font-medium mt-0.5">Unavailable</div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-800">₹{item.price}</span>
                    {item.is_available && (
                      <span className="w-7 h-7 rounded-full bg-indigo-600 text-white flex items-center justify-center text-lg font-bold leading-none">+</span>
                    )}
                  </div>
                </button>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}
