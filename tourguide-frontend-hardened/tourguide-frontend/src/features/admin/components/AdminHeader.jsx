import { useAuth } from "../../../context/AuthContext";

export default function AdminHeader({ activeTab }) {
  const { user, logout } = useAuth();
  const LABELS = {
    professionals: "Professional Approvals",
    bookings:      "All Bookings",
    guides:        "Guide Verification",
    itineraries:   "Itinerary Management",
    content:       "Video Content",
    "live-reports":"Live Field Reports",
  };
  return (
    <header className="bg-white border-b border-earth-100 px-6 py-4 flex items-center justify-between">
      <h1 className="font-display font-bold text-earth-900">
        {LABELS[activeTab] || "Dashboard"}
      </h1>
      <div className="flex items-center gap-3">
        <span className="text-sm text-earth-500">{user?.firstName} {user?.lastName}</span>
        <button onClick={logout}
          className="text-xs border border-earth-200 px-3 py-1.5 rounded-lg text-earth-600 hover:bg-earth-50">
          Logout
        </button>
      </div>
    </header>
  );
}
