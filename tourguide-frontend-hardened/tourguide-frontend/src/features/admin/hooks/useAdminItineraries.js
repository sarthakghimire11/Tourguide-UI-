import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { itineraryAPI } from "../../itineraries/api/itinerary.api";
import toast from "react-hot-toast";

export const useAdminItineraries = () => {
  const qc = useQueryClient();
  const [showCreate, setShowCreate]     = useState(false);
  const [updateTarget, setUpdateTarget] = useState(null);
  const [submitting, setSubmitting]     = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "itineraries"],
    queryFn: () => itineraryAPI.adminGetAll({ limit: 50 }).then(r => r.data),
  });

  const togglePublish = async (id, current) => {
    try {
      await itineraryAPI.togglePublish(id);
      toast.success(current ? "Set to draft." : "Published!");
      qc.invalidateQueries({ queryKey: ["admin", "itineraries"] });
    } catch { toast.error("Could not update."); }
  };

  const create = async (formData) => {
    try {
      setSubmitting(true);
      await itineraryAPI.create(formData);
      toast.success("Itinerary created.");
      qc.invalidateQueries({ queryKey: ["admin", "itineraries"] });
      setShowCreate(false);
    } catch (err) {
      toast.error(err.response?.data?.message || "Create failed.");
    } finally { setSubmitting(false); }
  };

  const addLocalUpdate = async (itineraryId, data) => {
    try {
      await itineraryAPI.addLocalUpdate(itineraryId, data);
      toast.success("Update posted.");
      setUpdateTarget(null);
    } catch { toast.error("Update failed."); }
  };

  return {
    itineraries: data?.data || [],
    isLoading, submitting,
    showCreate, setShowCreate,
    updateTarget, setUpdateTarget,
    togglePublish, create, addLocalUpdate,
  };
};
