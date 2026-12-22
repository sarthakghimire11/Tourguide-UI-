import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";

// Generic: must be logged in
export const ProtectedRoute = () => {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="flex items-center justify-center h-screen"><Spinner /></div>;
  return user ? <Outlet /> : <Navigate to="/login" state={{ from: location }} replace />;
};

// Role-specific guard
export const RoleRoute = ({ roles }) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="flex items-center justify-center h-screen"><Spinner /></div>;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (!roles.includes(user.role)) return <Navigate to="/" replace />;
  return <Outlet />;
};

const Spinner = () => (
  <div className="w-10 h-10 border-4 border-peak-200 border-t-peak-600 rounded-full animate-spin" />
);
