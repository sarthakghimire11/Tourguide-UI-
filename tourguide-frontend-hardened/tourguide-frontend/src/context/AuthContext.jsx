import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { authAPI } from "../lib/services";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchMe = useCallback(async () => {
    const token = localStorage.getItem("accessToken");
    if (!token) { setLoading(false); return; }
    try {
      const { data } = await authAPI.getMe();
      setUser(data.data);
    } catch {
      localStorage.removeItem("accessToken");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchMe(); }, [fetchMe]);

  const login = async (credentials) => {
    const { data } = await authAPI.login(credentials);
    localStorage.setItem("accessToken", data.data.accessToken);
    setUser(data.data.user);
    return data.data.user;
  };

  const logout = async () => {
    try { await authAPI.logout(); } catch { /* ignore */ }
    localStorage.removeItem("accessToken");
    setUser(null);
  };

  const isAdmin = user?.role === "admin";
  const isProfessional = [
    "hotelPartner",
    "transportPartner",
    "rentalPartner",
    "guidePartner"
  ].includes(user?.role);
  const isTourist = user?.role === "user";

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, logout, isAdmin, isProfessional, isTourist }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
};
