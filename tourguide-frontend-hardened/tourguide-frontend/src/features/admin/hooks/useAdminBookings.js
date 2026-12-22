import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { adminAPI } from "../api/admin.api";

export const useAdminBookings = () => {
  const [filters, setFilters] = useState({ status: "", serviceType: "", page: 1 });
  const [selected, setSelected] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "bookings", filters],
    queryFn: () => adminAPI.getAllBookings(filters).then(r => r.data),
  });

  return {
    bookings:   data?.data || [],
    pagination: data?.pagination,
    isLoading,
    filters, setFilters,
    selected, setSelected,
  };
};
