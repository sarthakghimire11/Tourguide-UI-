import { Button, Spinner, EmptyState, Badge } from "../../../../components/ui";
import { Map } from "lucide-react";

export default function ItineraryTable({ itineraries, isLoading, onTogglePublish, onAddUpdate }) {
  if (isLoading) return <div className="flex justify-center py-10"><Spinner/></div>;
  if (!itineraries.length) return <EmptyState icon={Map} title="No itineraries" description="Create the first one."/>;

  return (
    <div className="space-y-3">
      {itineraries.map(it => (
        <div key={it._id} className="card p-4 flex items-center justify-between gap-4">
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-earth-900 truncate">{it.title}</p>
            <p className="text-xs text-earth-400">{it.region} · {it.difficulty}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Badge label={it.isPublished ? "Published" : "Draft"} color={it.isPublished ? "confirmed" : "pending"}/>
            <Button size="sm" variant="secondary" onClick={() => onTogglePublish(it._id, it.isPublished)}>
              {it.isPublished ? "Unpublish" : "✅ Publish"}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => onAddUpdate(it)}>
              + Update
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
