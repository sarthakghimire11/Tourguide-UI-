import api from "../../../lib/axios";

export const transportAPI = {
  getAll:  (params)         => api.get("/transport", { params }),
  getById: (id)             => api.get(`/transport/${id}`),
  getMy:   ()               => api.get("/transport/partner/my"),
  create:  (formData)       => api.post("/transport", formData, { headers: { "Content-Type": "multipart/form-data" } }),
  update:  (id, formData)   => api.put(`/transport/${id}`, formData, { headers: { "Content-Type": "multipart/form-data" } }),
  delete:  (id)             => api.delete(`/transport/${id}`),
};
