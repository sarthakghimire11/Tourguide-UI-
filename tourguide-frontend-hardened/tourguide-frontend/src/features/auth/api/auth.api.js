import api from "../../../lib/axios";

export const authAPI = {
  signup:    (formData) => api.post("/auth/signup", formData, { headers: { "Content-Type": "multipart/form-data" } }),
  verifyOTP: (data)     => api.post("/auth/verify-otp", data),
  resendOTP: (email)    => api.post("/auth/resend-otp", { email }),
  login:     (data)     => api.post("/auth/login", data),
  logout:    ()         => api.post("/auth/logout"),
  getMe:     ()         => api.get("/users/me"),
};
