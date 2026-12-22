import { Button, Spinner, EmptyState } from "../../../../components/ui";

const STATUS_STYLE = {
  pending:   "bg-yellow-100 text-yellow-700",
  published: "bg-green-100 text-green-700",
  takendown: "bg-red-100 text-red-700",
};

export default function LiveReportTable({ reports, isLoading, onPublish, onTakedown, onEdit }) {
  if (isLoading) return <div className="flex justify-center py-10"><Spinner/></div>;
  if (!reports.length) return <EmptyState icon={() => <span className="text-4xl">📡</span>} title="No live reports" description="Reports submitted by partners appear here for review."/>;

  return (
    <div className="space-y-3">
      {reports.map(r => (
        <div key={r._id} className="card p-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLE[r.status]||"bg-earth-100 text-earth-600"}`}>
                  {r.status}
                </span>
                {r.department && <span className="text-xs text-earth-400 capitalize">{r.department.replace("_"," ")}</span>}
              </div>
              <p className="font-semibold text-earth-900">{r.title}</p>
              <p className="text-sm text-earth-600 line-clamp-2">{r.sections?.[0]?.description}</p>
              <p className="text-xs text-earth-400 mt-1">
                📍 {r.location?.name} · By {r.reporterName} · {new Date(r.issueDate).toLocaleDateString()}
              </p>
            </div>
            <div className="flex gap-2 shrink-0">
              <Button size="sm" variant="secondary" onClick={() => onEdit(r)}>Edit</Button>
              {r.status !== "published" && <Button size="sm" onClick={() => onPublish(r._id)}>Publish</Button>}
              {r.status === "published" && <Button size="sm" variant="danger" onClick={() => onTakedown(r._id)}>Take down</Button>}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
