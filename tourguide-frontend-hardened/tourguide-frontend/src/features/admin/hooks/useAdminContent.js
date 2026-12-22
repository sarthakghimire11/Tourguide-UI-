import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import axios from "axios";
import { adminAPI } from "../api/admin.api";
import { apiError } from "../../../lib/errors";
import { MAX_VIDEO_BYTES } from "../components/content/UploadContentModal";
import { contentAPI } from "../../itineraries/api/itinerary.api";
import toast from "react-hot-toast";

export const useAdminContent = () => {
  const qc = useQueryClient();
  const [showUpload, setShowUpload] = useState(false);
  const [uploading, setUploading]   = useState(false);
  const [progress, setProgress]     = useState(0);

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "content"],
    queryFn: () => contentAPI.getAllAdmin({ limit: 20 }).then(r => r.data),
  });

  // Browser -> Cloudinary directly (signed by our backend), then register the
  // asset's public_id with the API. The video never passes through Render.
  const upload = async (formData) => {
    const video = formData.get("video");
    formData.delete("video");
    if (!video || video.size > MAX_VIDEO_BYTES) { toast.error("Video must be 100 MB or smaller."); return; }
    try {
      setUploading(true); setProgress(0);

      const { data: sig } = await adminAPI.signUpload("content-video");
      const body = new FormData();
      Object.entries(sig.fields).forEach(([k, v]) => body.append(k, v));
      body.append("file", video);

      // Plain axios: no app Authorization header, no baseURL, no cookies.
      const { data: asset } = await axios.post(sig.uploadUrl, body, {
        withCredentials: false,
        onUploadProgress: (e) => e.total && setProgress(Math.round((e.loaded / e.total) * 100)),
      });

      formData.set("videoPublicId", asset.public_id);
      if (asset.duration) formData.set("duration", String(Math.round(asset.duration)));
      const thumb = formData.get("thumbnail");
      if (!thumb || !thumb.size) formData.delete("thumbnail");
      if (!formData.get("isPublished")) formData.set("isPublished", "false");

      await contentAPI.upload(formData);
      toast.success("Content uploaded.");
      qc.invalidateQueries({ queryKey: ["admin", "content"] });
      setShowUpload(false);
    } catch (err) {
      // Cloudinary's own errors look like { error: { message } }
      toast.error(err.response?.data?.error?.message || apiError(err, "Upload failed."));
    } finally { setUploading(false); setProgress(0); }
  };

  const remove = async (id) => {
    try {
      await contentAPI.delete(id);
      toast.success("Deleted.");
      qc.invalidateQueries({ queryKey: ["admin", "content"] });
    } catch { toast.error("Delete failed."); }
  };

  return { content: data?.data || [], isLoading, uploading, progress, showUpload, setShowUpload, upload, remove };
};
