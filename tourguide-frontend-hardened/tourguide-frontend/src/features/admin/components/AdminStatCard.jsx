export default function AdminStatCard({ label, value, icon, color = "peak" }) {
  const colors = {
    peak:   "bg-peak-50 text-peak-700 border-peak-100",
    green:  "bg-green-50 text-green-700 border-green-100",
    amber:  "bg-amber-50 text-amber-700 border-amber-100",
    red:    "bg-red-50 text-red-700 border-red-100",
  };
  return (
    <div className={`rounded-2xl border p-5 ${colors[color] || colors.peak}`}>
      <div className="flex items-center justify-between mb-2">
        <p className="text-sm font-medium opacity-80">{label}</p>
        {icon && <span className="text-2xl">{icon}</span>}
      </div>
      <p className="text-3xl font-bold">{value}</p>
    </div>
  );
}
