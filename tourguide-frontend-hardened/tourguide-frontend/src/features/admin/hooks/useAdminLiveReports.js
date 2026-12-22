import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { liveReportAPI } from "../../live-reports/api/live-report.api";
import toast from "react-hot-toast";

export const useAdminLiveReports = () => {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter]   = useState("");
  const [keywordFilter, setKeywordFilter] = useState("");
  const [editing, setEditing] = useState(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin", "liveReports", statusFilter, keywordFilter],
    queryFn: () => liveReportAPI.getAllAdmin({
      status: statusFilter || undefined, keyword: keywordFilter || undefined, limit: 50,
    }).then(r => r.data.data),
    refetchInterval: 15_000,
  });

  const publish = async (id) => {
    try {
      await liveReportAPI.publish(id);
      toast.success("Report published — now visible to tourists.");
      qc.invalidateQueries({ queryKey: ["admin", "liveReports"] });
    } catch { toast.error("Could not publish."); }
  };

  const takedown = async (id) => {
    try {
      await liveReportAPI.takedown(id);
      toast.success("Report taken down.");
      qc.invalidateQueries({ queryKey: ["admin", "liveReports"] });
    } catch { toast.error("Could not take down."); }
  };

  return {
    reports: data || [], isLoading, refetch,
    statusFilter, setStatusFilter, keywordFilter, setKeywordFilter,
    editing, setEditing, publish, takedown,
  };
};
