import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Radio, MapPin, Calendar, Link as LinkIcon, Newspaper, User } from "lucide-react";
import { liveReportAPI } from "../../../lib/services";
import { Spinner, EmptyState, Modal, Select, Pagination } from "../../../components/ui/index";
import { useSocket } from "../../../context/SocketContext";

const KEYWORDS = [
  { value: "weather",         label: "Weather" },
  { value: "seasonal",        label: "Seasonal" },
  { value: "accidental",      label: "Accidental" },
  { value: "road_conditions", label: "Road conditions" },
  { value: "accommodation",   label: "Accommodation" },
  { value: "cultural",        label: "Cultural" },
  { value: "natural",         label: "Natural" },
  { value: "rescue",          label: "Rescue" },
  { value: "health",          label: "Health" },
  { value: "awareness",       label: "Awareness" },
  { value: "promotional",     label: "Promotional" },
  { value: "other",           label: "Other" },
];
const KEYWORD_LABEL = Object.fromEntries(KEYWORDS.map(k => [k.value, k.label]));

const DEPARTMENT_LABEL = {
  hotel: "Hotel", bus_partner: "Bus Partner", guide: "Guide", governmental: "Governmental",
  local_body: "Local Body", organisational: "Organisational", media_team: "Media Team", other: "Other",
};

export default function LiveReports() {
  const { onLiveReport } = useSocket();
  const qc = useQueryClient();
  const [keyword, setKeyword] = useState("");
  const [page, setPage]       = useState(1);
  const [selectedId, setSelectedId] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ["publishedLiveReports", keyword, page],
    queryFn: () => liveReportAPI.getPublished({ keyword: keyword || undefined, page, limit: 12 })
      .then(r => r.data),
  });

  const { data: detail, isLoading: detailLoading } = useQuery({
    queryKey: ["publishedLiveReport", selectedId],
    queryFn: () => liveReportAPI.getById(selectedId).then(r => r.data.data),
    enabled: !!selectedId,
  });

  
  useEffect(() => {
    const refresh = () => qc.invalidateQueries({ queryKey: ["publishedLiveReports"] });
    const unsub = onLiveReport(refresh);
    return unsub;
  }, [onLiveReport, qc]);

  const reports    = data?.data || [];
  const pagination = data?.pagination;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8 flex items-center gap-2">
        <Radio size={22} className="text-red-500" />
        <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
        <div>
          <h1 className="font-display text-3xl font-bold text-earth-900">Live Reports</h1>
          <p className="text-earth-500 mt-1">Real-time updates from partners on the ground — weather, road conditions, safety and more.</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 mb-8 p-4 bg-white rounded-2xl border border-earth-100">
        <Select value={keyword} onChange={e => { setKeyword(e.target.value); setPage(1); }} className="flex-1 min-w-48">
          <option value="">All categories</option>
          {KEYWORDS.map(k => <option key={k.value} value={k.value}>{k.label}</option>)}
        </Select>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20"><Spinner size="lg" /></div>
      ) : reports.length === 0 ? (
        <EmptyState icon={Newspaper} title="No live reports right now"
          description="Check back soon — partner updates on conditions and events will appear here." />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {reports.map(r => (
              <button key={r._id} onClick={() => setSelectedId(r._id)}
                className="card overflow-hidden text-left hover:shadow-lg hover:-translate-y-0.5 transition-all">
                {r.images?.[0] ? (
                  <img src={r.images[0]} alt={r.title} className="w-full h-40 object-cover" />
                ) : (
                  <div className="w-full h-40 bg-gradient-to-br from-peak-50 to-blue-50 flex items-center justify-center">
                    <Newspaper size={32} className="text-peak-300" />
                  </div>
                )}
                <div className="p-4">
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {r.sections?.slice(0, 2).map((s, i) => (
                      <span key={i} className="badge text-xs bg-peak-50 text-peak-700">{KEYWORD_LABEL[s.keyword] || s.keyword}</span>
                    ))}
                  </div>
                  <h3 className="font-display font-bold text-earth-900 leading-snug mb-2 line-clamp-2">{r.title}</h3>
                  <div className="flex items-center gap-1.5 text-xs text-earth-500 mb-1">
                    <Calendar size={12} /> {new Date(r.issueDate).toLocaleDateString()}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-earth-500">
                    <MapPin size={12} /> {r.location?.name}
                  </div>
                </div>
              </button>
            ))}
          </div>

          {pagination && <Pagination page={pagination.page} pages={pagination.pages} onChange={setPage} />}
        </>
      )}

      {/* Detail modal */}
      <Modal open={!!selectedId} onClose={() => setSelectedId(null)} title={detail?.title || "Live report"} maxWidth="max-w-2xl">
        {detailLoading ? (
          <div className="flex justify-center py-10"><Spinner /></div>
        ) : detail && (
          <div className="space-y-4">
            {detail.images?.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {detail.images.map((src, i) => <img key={i} src={src} alt="" className="w-full h-28 object-cover rounded-lg" />)}
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
              {detail.sections?.map((s, i) => (
                <span key={i} className="badge text-xs bg-peak-50 text-peak-700">{KEYWORD_LABEL[s.keyword] || s.keyword}</span>
              ))}
              {detail.department && (
                <span className="badge text-xs bg-earth-100 text-earth-600">{DEPARTMENT_LABEL[detail.department] || detail.department}</span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm text-earth-600">
              <p className="flex items-center gap-1.5"><Calendar size={14} /> Issued {new Date(detail.issueDate).toLocaleDateString()}</p>
              <p className="flex items-center gap-1.5"><Calendar size={14} /> Effective till {new Date(detail.effectiveUntil).toLocaleDateString()}</p>
              <p className="flex items-center gap-1.5"><MapPin size={14} /> {detail.location?.name}{detail.location?.landmark ? ` · ${detail.location.landmark}` : ""}</p>
              <p className="flex items-center gap-1.5"><User size={14} /> {detail.reporterName}</p>
            </div>

            <div className="space-y-3 pt-1">
              {detail.sections?.map((s, i) => (
                <div key={i}>
                  <p className="text-xs font-semibold text-peak-700 uppercase mb-1">{KEYWORD_LABEL[s.keyword] || s.keyword}</p>
                  <p className="text-sm text-earth-700 leading-relaxed whitespace-pre-wrap">{s.description}</p>
                </div>
              ))}
            </div>

            {detail.source && (
              <p className="text-xs text-earth-500 flex items-center gap-1.5 pt-2 border-t border-earth-100">
                <LinkIcon size={12} /> Source: {detail.source}
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
