// Content.jsx
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PlayCircle, Eye } from "lucide-react";
import { contentAPI } from "../../../lib/services";
import { Spinner, EmptyState, Pagination, Modal, Select } from "../../../components/ui/index";

const CATEGORIES = ["itinerary-guide","destination-highlight","safety-tips","gear-review","cultural"];

export default function ContentPage() {
  const [filters, setFilters] = useState({ category: "", page: 1 });
  const [watching, setWatching] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ["content", filters],
    queryFn: () => contentAPI.getAll(filters).then((r) => r.data),
  });

  const handleWatch = async (item) => {
    const { data } = await contentAPI.getById(item._id);
    setWatching(data.data);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <h1 className="section-title mb-2">Video Guides</h1>
        <p className="text-earth-500">Expert destination guides, safety tips, gear reviews and cultural insights.</p>
      </div>

      <div className="flex flex-wrap gap-3 mb-8 p-4 bg-white rounded-2xl border border-earth-100">
        <div className="flex flex-wrap gap-2">
          {[{ value: "", label: "All" }, ...CATEGORIES.map((c) => ({ value: c, label: c.replace(/-/g, " ") }))].map((opt) => (
            <button key={opt.value} onClick={() => setFilters((f) => ({ ...f, category: opt.value, page: 1 }))}
              className={`px-4 py-1.5 rounded-full text-sm font-medium capitalize transition-colors ${filters.category === opt.value ? "bg-peak-600 text-white" : "bg-earth-100 text-earth-600 hover:bg-earth-200"}`}>
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20"><Spinner size="lg" /></div>
      ) : data?.data?.length === 0 ? (
        <EmptyState icon={PlayCircle} title="No videos yet" description="Check back soon." />
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {data?.data?.map((item) => (
              <div key={item._id} className="card overflow-hidden group cursor-pointer" onClick={() => handleWatch(item)}>
                <div className="relative h-48 bg-earth-900 overflow-hidden">
                  {item.thumbnailUrl
                    ? <img src={item.thumbnailUrl} alt={item.title} className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" />
                    : <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-peak-900 to-earth-900" />}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-14 h-14 bg-white/90 rounded-full flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                      <PlayCircle size={28} className="text-peak-600" />
                    </div>
                  </div>
                  <div className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-2 py-0.5 rounded">
                    {item.duration ? `${Math.floor(item.duration / 60)}:${String(item.duration % 60).padStart(2, "0")}` : "Video"}
                  </div>
                </div>
                <div className="p-4">
                  <span className="badge bg-earth-100 text-earth-600 capitalize mb-2">{item.category?.replace(/-/g, " ")}</span>
                  <h3 className="font-semibold text-earth-900 line-clamp-2 mt-1">{item.title}</h3>
                  <div className="flex items-center gap-1 text-xs text-earth-400 mt-2">
                    <Eye size={12} /> {item.views?.toLocaleString()} views
                  </div>
                </div>
              </div>
            ))}
          </div>
          <Pagination page={filters.page} pages={data?.pagination?.pages || 1}
            onChange={(p) => setFilters((f) => ({ ...f, page: p }))} />
        </>
      )}

      <Modal open={!!watching} onClose={() => setWatching(null)} title={watching?.title || ""} maxWidth="max-w-3xl">
        {watching && (
          <div>
            <div className="rounded-xl overflow-hidden bg-black mb-4 aspect-video">
              <video src={watching.videoUrl} controls className="w-full h-full" autoPlay />
            </div>
            {watching.description && <p className="text-earth-600 text-sm">{watching.description}</p>}
            {watching.tags?.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {watching.tags.map((tag) => (
                  <span key={tag} className="px-2 py-0.5 bg-earth-100 text-earth-500 rounded-full text-xs">#{tag}</span>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
