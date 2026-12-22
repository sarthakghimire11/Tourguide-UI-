import api from "../../../lib/axios";

export const itineraryAPI = {
  getAll:        (params)         => api.get("/itineraries", { params }),
  getById:       (id)             => api.get(`/itineraries/${id}`),
  adminGetAll:   (params)         => api.get("/itineraries/admin/all", { params }),
  create:        (formData)       => api.post("/itineraries", formData, { headers: { "Content-Type": "multipart/form-data" } }),
  update:        (id, formData)   => api.put(`/itineraries/${id}`, formData, { headers: { "Content-Type": "multipart/form-data" } }),
  addLocalUpdate:(id, data)       => api.post(`/itineraries/${id}/local-update`, data),
  togglePublish: (id)             => api.patch(`/itineraries/${id}/publish`),
};


export const contentAPI = {
  getAll:      (params)   => api.get("/itineraries/content/all", { params }),
  getById:     (id)       => api.get(`/itineraries/content/${id}`),
  getAllAdmin: (params)   => api.get("/itineraries/content/admin/all", { params }),
  upload:      (formData) => api.post("/itineraries/content", formData, { headers: { "Content-Type": "multipart/form-data" } }),
  update:  (id, formData)   => api.put(`/itineraries/content/${id}`, formData, { headers: { "Content-Type": "multipart/form-data" } }),
  delete:  (id)             => api.delete(`/itineraries/content/${id}`),
};
