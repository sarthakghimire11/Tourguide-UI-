import api from "../../../lib/axios";

export const liveReportAPI = {
  getPublished: (params)        => api.get("/field-reports/live", { params }),
  getById:      (id)            => api.get(`/field-reports/live/${id}`),
  getMy:        ()              => api.get("/field-reports/live/my/reports"),
  getAllAdmin:  (params)        => api.get("/field-reports/live/admin/all", { params }),
  create:       (formData)      => api.post("/field-reports/live", formData, { headers: { "Content-Type": "multipart/form-data" } }),
  update:       (id, formData)  => api.put(`/field-reports/live/${id}`, formData, { headers: { "Content-Type": "multipart/form-data" } }),
  publish:      (id)            => api.patch(`/field-reports/live/${id}/publish`),
  takedown:     (id)            => api.patch(`/field-reports/live/${id}/takedown`),
};
