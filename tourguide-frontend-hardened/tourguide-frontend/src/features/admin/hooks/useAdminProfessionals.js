import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { adminAPI } from "../api/admin.api";
import api from "../../../lib/axios";
import toast from "react-hot-toast";

export const useAdminProfessionals = () => {
  const qc = useQueryClient();
  const [view, setView]         = useState("pending"); // pending | approved | rejected
  const [reviewing, setReviewing] = useState(null);      // professional pending reject-reason entry

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "professionals", view],
    staleTime: 0, gcTime: 0, refetchOnMount: "always", // signed document URLs are short-lived
    queryFn: () => view === "pending"
      ? adminAPI.getPendingProfessionals().then(r => r.data.data)
      : api.get(`/users/admin/professionals?status=${view}`).then(r => r.data.data),
  });

  const review = async (id, decision, reason) => {
    try {
      await adminAPI.reviewProfessional(id, { decision, reason });
      toast.success(`Professional ${decision}.`);
      qc.invalidateQueries({ queryKey: ["admin", "professionals"] });
      setReviewing(null);
    } catch {
      toast.error("Action failed.");
    }
  };

  return { professionals: data || [], isLoading, view, setView, reviewing, setReviewing, review };
};
