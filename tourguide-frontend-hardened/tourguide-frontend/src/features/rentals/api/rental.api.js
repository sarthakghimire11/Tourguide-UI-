import api from "../../../lib/axios";

export const rentalAPI = {
  getAll:  (params)         => api.get("/rentals", { params }),
  getById: (id)             => api.get(`/rentals/${id}`),
  getMy:   ()               => api.get("/rentals/partner/my"),
  create:  (formData)       => api.post("/rentals", formData, { headers: { "Content-Type": "multipart/form-data" } }),
  update:  (id, formData)   => api.put(`/rentals/${id}`, formData, { headers: { "Content-Type": "multipart/form-data" } }),
  delete:  (id)             => api.delete(`/rentals/${id}`),
};
