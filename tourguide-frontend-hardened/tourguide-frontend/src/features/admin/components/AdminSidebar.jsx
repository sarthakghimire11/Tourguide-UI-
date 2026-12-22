const TABS = [
  { key: "professionals", label: " Professionals" },
  { key: "bookings",      label: " Bookings" },
  { key: "guides",        label: " Guides" },
  { key: "itineraries",   label: "🗺 Itineraries" },
  { key: "content",       label: " Content" },
  { key: "live-reports",  label: " Live Reports" },
];

export default function AdminSidebar({ activeTab, onTabChange }) {
  return (
    <nav className="w-56 shrink-0 bg-white border-r border-earth-100 flex flex-col py-4">
      <div className="px-5 mb-6">
        <h2 className="font-display font-bold text-earth-900 text-lg">Admin Panel</h2>
        <p className="text-xs text-earth-400">TourGuide UI</p>
      </div>
      {TABS.map(tab => (
        <button key={tab.key} onClick={() => onTabChange(tab.key)}
          className={`w-full text-left px-5 py-2.5 text-sm font-medium transition-colors ${
            activeTab === tab.key
              ? "bg-peak-50 text-peak-700 border-r-2 border-peak-600"
              : "text-earth-600 hover:bg-earth-50"
          }`}>
          {tab.label}
        </button>
      ))}
    </nav>
  );
}
