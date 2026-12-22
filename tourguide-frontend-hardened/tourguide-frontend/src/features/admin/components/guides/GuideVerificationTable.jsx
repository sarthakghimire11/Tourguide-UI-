import { Button, Spinner, EmptyState } from "../../../../components/ui";
import { Users } from "lucide-react";

export default function GuideVerificationTable({ guides, isLoading, onSelect }) {
  if (isLoading) return <div className="flex justify-center py-10"><Spinner/></div>;
  if (!guides.length) return <EmptyState icon={Users} title="No guides" description="No guides registered yet."/>;

  return (
    <div className="space-y-3">
      {guides.map(g => (
        <div key={g._id} className="card p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {g.profileImage
              ? <img src={g.profileImage} alt="" className="w-10 h-10 rounded-full object-cover"/>
              : <div className="w-10 h-10 rounded-full bg-peak-100 flex items-center justify-center text-peak-700 font-semibold">{g.fullName?.[0]}</div>
            }
            <div>
              <p className="font-medium text-earth-900">{g.fullName}</p>
              <p className="text-xs text-earth-400">{g.specializations?.join(", ")}</p>
            </div>
          </div>
          <Button size="sm" variant="secondary" onClick={() => onSelect(g)}>Review</Button>
        </div>
      ))}
    </div>
  );
}
