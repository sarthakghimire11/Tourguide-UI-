import ProfessionalStatusBadge from "./ProfessionalStatusBadge";
import { Button, Spinner, EmptyState } from "../../../../components/ui";
import { Users } from "lucide-react";

export default function ProfessionalTable({ professionals, isLoading, onReview }) {
  if (isLoading) return <div className="flex justify-center py-16"><Spinner size="lg"/></div>;
  if (!professionals.length)
    return <EmptyState icon={Users} title="No pending professionals" description="All caught up!"/>;

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-earth-100 text-left text-xs text-earth-400 uppercase">
            <th className="pb-3 pr-4">Name</th>
            <th className="pb-3 pr-4">Email</th>
            <th className="pb-3 pr-4">Role</th>
            <th className="pb-3 pr-4">Status</th>
            <th className="pb-3">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-earth-50">
          {professionals.map(p => (
            <tr key={p._id} className="hover:bg-earth-50 transition-colors">
              <td className="py-3 pr-4 font-medium text-earth-900">{p.firstName} {p.lastName}</td>
              <td className="py-3 pr-4 text-earth-500">{p.email}</td>
              <td className="py-3 pr-4 capitalize text-earth-600">{p.role}</td>
              <td className="py-3 pr-4">
                <ProfessionalStatusBadge status={p.professionalDetails?.approvalStatus}/>
              </td>
              <td className="py-3">
                <Button size="sm" onClick={() => onReview(p)}>Review</Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
