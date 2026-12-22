import api from "../../../lib/axios";

export const fieldReportAPI = {
  getAll:          (params) => api.get("/field-reports", { params }),
  getForItinerary: (id)     => api.get(`/field-reports/itinerary/${id}`),
  getMy:           ()       => api.get("/field-reports/my"),
  create:          (data)   => api.post("/field-reports", data),
  verify:          (id)     => api.patch(`/field-reports/${id}/verify`),
  delete:          (id)     => api.delete(`/field-reports/${id}`),
};
