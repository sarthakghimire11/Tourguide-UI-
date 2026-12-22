import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { adminAPI } from "../api/admin.api";
import toast from "react-hot-toast";

export const useAdminGuides = () => {
  const qc = useQueryClient();
  const [view, setView]         = useState("false"); // "false" = pending, "true" = verified
  const [selected, setSelected] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "guides", view],
    staleTime: 0, gcTime: 0, refetchOnMount: "always", // signed document URLs are short-lived
    queryFn: () => adminAPI.getAllGuides({ verified: view }).then(r => r.data.data),
  });

  const decide = async (id, decision, note) => {
    try {
      await adminAPI.verifyGuide(id, { decision, note });
      toast.success(decision === "verified" ? "Guide verified." : "Guide marked as rejected.");
      qc.invalidateQueries({ queryKey: ["admin", "guides"] });
      setSelected(null);
    } catch (err) {
      toast.error(err.response?.data?.message || "Action failed.");
    }
  };

  return { guides: data || [], isLoading, view, setView, selected, setSelected, decide };
};
