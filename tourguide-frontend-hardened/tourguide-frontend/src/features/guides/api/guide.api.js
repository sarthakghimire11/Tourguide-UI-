import api from "../../../lib/axios";

export const guideAPI = {
  getAll:       (params)       => api.get("/guides", { params }),
  getById:      (id)           => api.get(`/guides/${id}`),
  getMyProfile: ()             => api.get("/guides/partner/my"),
  create:       (formData)     => api.post("/guides", formData, { headers: { "Content-Type": "multipart/form-data" } }),
  update:       (formData)     => api.put("/guides/partner/update", formData, { headers: { "Content-Type": "multipart/form-data" } }),
  addCondition: (data)         => api.post("/guides/condition", data),
  // Posts — places this guide has taken tourists.
  addPost:      (formData)     => api.post("/guides/posts", formData, { headers: { "Content-Type": "multipart/form-data" } }),
  deletePost:   (postId)       => api.delete(`/guides/posts/${postId}`),
};
