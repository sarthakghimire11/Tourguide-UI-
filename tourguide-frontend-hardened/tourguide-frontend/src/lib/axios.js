import axios from "axios";

// Production: leave VITE_API_BASE_URL unset so requests go to "/api" on the
// Vercel origin, which vercel.json rewrites to the Render backend. That keeps
// the HttpOnly SameSite=Strict refresh cookie first-party.
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

// Custom header the backend requires on cookie-based endpoints (/auth/refresh,
// /auth/logout). A cross-site form/image cannot set it, which blocks CSRF.
const XHR_HEADERS = { "X-Requested-With": "XMLHttpRequest" };

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // sends refresh-token cookie automatically
  headers: XHR_HEADERS,
});

// Attach access token to every request
api.interceptors.request.use((config) => {
  let token = null;
  try { token = localStorage.getItem("accessToken"); } catch { /* storage blocked */ }
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let refreshPromise = null;

/**
 * Exchange the HttpOnly refresh cookie for a new access token. Concurrent
 * callers share one in-flight request (so a rotating refresh token is never
 * replayed). Returns the new access token or throws.
 */
export const refreshAccessToken = () => {
  if (!refreshPromise) {
    refreshPromise = axios
      .post(`${API_BASE_URL}/auth/refresh`, {}, { withCredentials: true, headers: XHR_HEADERS })
      .then(({ data }) => {
        const token = data.data.accessToken;
        localStorage.setItem("accessToken", token);
        return token;
      })
      .finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
};

// Auto-refresh on 401 TOKEN_EXPIRED; all concurrent 401s wait on one refresh.
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (
      original &&
      error.response?.status === 401 &&
      error.response?.data?.code === "TOKEN_EXPIRED" &&
      !original._retry
    ) {
      original._retry = true;
      try {
        const token = await refreshAccessToken();
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      } catch (err) {
        // Only bounce to /login if the user actually had a session.
        let hadToken = false;
        try { hadToken = !!localStorage.getItem("accessToken"); localStorage.removeItem("accessToken"); } catch { /* ignore */ }
        if (hadToken && window.location.pathname !== "/login") window.location.href = "/login";
        return Promise.reject(err);
      }
    }
    return Promise.reject(error);
  }
);

export default api;
