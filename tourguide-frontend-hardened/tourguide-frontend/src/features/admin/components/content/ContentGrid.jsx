import { Trash2 } from "lucide-react";
import { Spinner, EmptyState } from "../../../../components/ui";

export default function ContentGrid({ content, isLoading, onDelete }) {
  if (isLoading) return <div className="flex justify-center py-10"><Spinner/></div>;
  if (!content.length) return <EmptyState icon={() => <span className="text-4xl">🎬</span>} title="No content" description="Upload the first video."/>;

  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {content.map(c => (
        <div key={c._id} className="card overflow-hidden group">
          {(c.thumbnailUrl || c.thumbnail) && (
            <img src={c.thumbnailUrl || c.thumbnail} alt={c.title} className="w-full h-36 object-cover"/>
          )}
          <div className="p-3 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-medium text-earth-900 truncate text-sm">{c.title}</p>
              <p className="text-xs text-earth-400 capitalize">{(c.category || c.contentType || "").replace("-", " ")}</p>
            </div>
            <button onClick={() => onDelete(c._id)}
              className="shrink-0 text-red-400 hover:text-red-600 p-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <Trash2 size={15}/>
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
