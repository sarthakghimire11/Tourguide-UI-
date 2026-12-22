import api from "../../../lib/axios";

export const hotelAPI = {
  getAll:  (params)         => api.get("/hotels", { params }),
  getById: (id)             => api.get(`/hotels/${id}`),
  getMy:   ()               => api.get("/hotels/partner/my"),
  create:  (formData)       => api.post("/hotels", formData, { headers: { "Content-Type": "multipart/form-data" } }),
  update:  (id, formData)   => api.put(`/hotels/${id}`, formData, { headers: { "Content-Type": "multipart/form-data" } }),
  delete:  (id)             => api.delete(`/hotels/${id}`),
};
