import api from "../../../lib/axios";

export const bookingAPI = {
  create:             (data)       => api.post("/bookings", data),
  getMy:              (params)     => api.get("/bookings/my", { params }),
  getById:            (id)         => api.get(`/bookings/${id}`),
  cancel:             (id, reason) => api.patch(`/bookings/${id}/cancel`, { reason }),
  review:             (id, data)   => api.post(`/bookings/${id}/review`, data),
  getPartnerBookings: (params)     => api.get("/bookings/partner/incoming", { params }),
  updateStatus:       (id, data)   => api.patch(`/bookings/${id}/status`, data),
  adminGetAll:        (params)     => api.get("/bookings/admin/all", { params }),
};
