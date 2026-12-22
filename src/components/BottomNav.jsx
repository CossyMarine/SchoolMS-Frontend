export default function BottomNav({ items, activeTab, onChange }) {
  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-20 bg-white border-t border-slate-200 grid print:hidden"
      style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}
    >
      {items.map((n) => (
        <button
          key={n.key}
          onClick={() => onChange(n.key)}
          className={`flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold ${activeTab === n.key ? "text-orange-600" : "text-slate-500"}`}
        >
          <i className={`fa-solid ${n.icon} text-base`} />
          {n.short}
        </button>
      ))}
    </nav>
  );
}
