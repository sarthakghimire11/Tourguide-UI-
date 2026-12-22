import api from "../../../lib/axios";

export const adminAPI = {
  getPendingProfessionals: ()          => api.get("/users/admin/pending-professionals"),
  reviewProfessional:      (id, data)  => api.patch(`/users/admin/professionals/${id}/review`, data),
  getAllBookings:           (params)    => api.get("/bookings/admin/all", { params }),
  // Guide degree/certificate verification
  getAllGuides:             (params)    => api.get("/guides/admin/all", { params }),
  // Server-authorised Cloudinary upload signature (admin only)
  signUpload:               (purpose)   => api.post("/uploads/sign", { purpose }),
  verifyGuide:              (id, data)  => api.patch(`/guides/admin/${id}/verify`, data),
};
