import { Button, Spinner, EmptyState, Badge } from "../../../../components/ui";
import { BookOpen } from "lucide-react";

export default function BookingTable({ bookings, isLoading, onSelect }) {
  if (isLoading) return <div className="flex justify-center py-16"><Spinner size="lg"/></div>;
  if (!bookings.length) return <EmptyState icon={BookOpen} title="No bookings" description="No bookings match your filters."/>;

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-earth-100 text-left text-xs text-earth-400 uppercase">
            <th className="pb-3 pr-4">Customer</th>
            <th className="pb-3 pr-4">Service</th>
            <th className="pb-3 pr-4">Type</th>
            <th className="pb-3 pr-4">Amount</th>
            <th className="pb-3 pr-4">Status</th>
            <th className="pb-3">Date</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-earth-50">
          {bookings.map(b => (
            <tr key={b._id} className="hover:bg-earth-50 cursor-pointer" onClick={() => onSelect(b)}>
              <td className="py-3 pr-4 font-medium">{b.user?.firstName} {b.user?.lastName}</td>
              <td className="py-3 pr-4 text-earth-600">{b.service?.name || b.service?.vehicleName || "—"}</td>
              <td className="py-3 pr-4 capitalize text-earth-500">{b.serviceType}</td>
              <td className="py-3 pr-4 font-semibold">NPR {b.totalAmount?.toLocaleString()}</td>
              <td className="py-3 pr-4"><Badge label={b.status}/></td>
              <td className="py-3 text-earth-400 text-xs">{new Date(b.createdAt).toLocaleDateString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
