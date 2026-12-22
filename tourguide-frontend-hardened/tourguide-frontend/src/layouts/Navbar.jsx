import { useState } from "react";
import { Link, useNavigate, NavLink } from "react-router-dom";
import { Mountain, Menu, X, User, LogOut, LayoutDashboard, ChevronDown, MessageSquare } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import toast from "react-hot-toast";

const navLinks = [
  { to: "/hotels", label: "Hotels" },
  { to: "/transport", label: "Transport" },
  { to: "/rentals", label: "Rentals" },
  { to: "/guides", label: "Guides" },
  { to: "/itineraries", label: "Itineraries" },
  { to: "/live-reports", label: "Live Reports" },
  { to: "/content", label: "Videos" },
];

export default function Navbar() {
  const { user, logout, isAdmin, isProfessional } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [dropOpen, setDropOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    toast.success("Logged out");
    navigate("/");
  };

  const dashboardPath = isAdmin ? "/admin" : isProfessional ? "/professional" : "/dashboard";
  const { totalUnread } = useSocket();

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-earth-100 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 font-display font-bold text-xl text-earth-900">
            <div className="w-8 h-8 bg-gradient-to-br from-peak-500 to-peak-700 rounded-lg flex items-center justify-center">
              <Mountain size={18} className="text-white" />
            </div>
            TourGuide<span className="text-peak-600">UI</span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((l) => (
              <NavLink key={l.to} to={l.to}
                className={({ isActive }) =>
                  `px-3 py-2 rounded-lg text-sm font-medium transition-colors ${isActive ? "bg-peak-50 text-peak-700" : "text-earth-600 hover:text-peak-600 hover:bg-earth-50"}`}>
                {l.label}
              </NavLink>
            ))}
          </nav>

          {/* Right actions */}
          <div className="flex items-center gap-3">
            {user && (
            <Link to="/chat" className="relative p-2 rounded-lg hover:bg-earth-50 transition-colors">
              <MessageSquare size={20} className="text-earth-600" />
              {totalUnread > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                  {totalUnread > 9 ? "9+" : totalUnread}
                </span>
              )}
            </Link>
          )}
          {user ? (
              <div className="relative">
                <button onClick={() => setDropOpen(!dropOpen)}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-earth-50 transition-colors">
                  <div className="w-8 h-8 bg-peak-100 rounded-full flex items-center justify-center">
                    <User size={16} className="text-peak-700" />
                  </div>
                  <span className="hidden sm:block text-sm font-medium text-earth-700">{user.firstName}</span>
                  <ChevronDown size={14} className={`text-earth-400 transition-transform ${dropOpen ? "rotate-180" : ""}`} />
                </button>
                {dropOpen && (
                  <div className="absolute right-0 mt-2 w-52 bg-white rounded-xl shadow-xl border border-earth-100 py-1.5 z-50">
                    <div className="px-4 py-2.5 border-b border-earth-100">
                      <p className="font-semibold text-sm text-earth-900">{user.firstName} {user.lastName}</p>
                      <p className="text-xs text-earth-400 capitalize">{user.role}</p>
                    </div>
                    <Link to={dashboardPath} onClick={() => setDropOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-earth-700 hover:bg-peak-50 hover:text-peak-700 transition-colors">
                      <LayoutDashboard size={15} /> Dashboard
                    </Link>
                    {!isProfessional && !isAdmin && (
                      <Link to="/bookings" onClick={() => setDropOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-earth-700 hover:bg-peak-50 hover:text-peak-700 transition-colors">
                        <User size={15} /> My Bookings
                      </Link>
                    )}
                    <button onClick={() => { handleLogout(); setDropOpen(false); }}
                      className="flex items-center gap-2.5 w-full px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors">
                      <LogOut size={15} /> Log out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login" className="btn-secondary text-sm px-4 py-2">Log in</Link>
                <Link to="/signup" className="btn-primary text-sm px-4 py-2">Sign up</Link>
              </div>
            )}
            <button className="md:hidden p-2 rounded-lg hover:bg-earth-100" onClick={() => setMenuOpen(!menuOpen)}>
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="md:hidden border-t border-earth-100 bg-white px-4 py-3 space-y-1">
          {navLinks.map((l) => (
            <NavLink key={l.to} to={l.to} onClick={() => setMenuOpen(false)}
              className="block px-3 py-2.5 rounded-lg text-sm font-medium text-earth-700 hover:bg-earth-50">
              {l.label}
            </NavLink>
          ))}
        </div>
      )}
    </header>
  );
}
