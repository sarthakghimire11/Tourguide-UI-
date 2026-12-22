import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Map, Clock, TrendingUp, AlertCircle, ChevronDown, ChevronUp,
         CloudRain, AlertTriangle, Tent, Bus, Star, Zap, Info, CheckCircle,
         Radio, RefreshCw } from "lucide-react";
import { itineraryAPI } from "../../../lib/services";
import api from "../../../lib/axios";
import { Spinner, EmptyState, Pagination, Select, Modal } from "../../../components/ui/index";
import { useSocket } from "../../../context/SocketContext";


const TYPE_CONFIG = {
  weather:           { icon: CloudRain,    label: "Weather",         bg: "bg-blue-50",   border: "border-blue-200",   text: "text-blue-700"   },
  road:              { icon: AlertTriangle, label: "Road",           bg: "bg-orange-50", border: "border-orange-200", text: "text-orange-700" },
  accident:          { icon: AlertTriangle, label: "Accident",       bg: "bg-red-50",    border: "border-red-200",    text: "text-red-700"    },
  trail:             { icon: TrendingUp,   label: "Trail",           bg: "bg-yellow-50", border: "border-yellow-200", text: "text-yellow-700" },
  hotel_availability:{ icon: Tent,         label: "Hotel",           bg: "bg-purple-50", border: "border-purple-200", text: "text-purple-700" },
  cultural_event:    { icon: Star,         label: "Cultural Event",  bg: "bg-pink-50",   border: "border-pink-200",   text: "text-pink-700"   },
  trek_junction:     { icon: Map,          label: "Trek Junction",   bg: "bg-green-50",  border: "border-green-200",  text: "text-green-700"  },
  emergency:         { icon: Zap,          label: "Emergency",       bg: "bg-red-100",   border: "border-red-300",    text: "text-red-800"    },
  general:           { icon: Info,         label: "Update",          bg: "bg-earth-50",  border: "border-earth-200",  text: "text-earth-700"  },
};

const SEVERITY_BADGE = {
  info:     "bg-gray-100 text-gray-600",
  low:      "bg-green-100 text-green-700",
  medium:   "bg-yellow-100 text-yellow-700",
  high:     "bg-orange-100 text-orange-700",
  critical: "bg-red-100 text-red-800 font-bold animate-pulse",
};

const diffColor = {
  easy: "bg-green-100 text-green-700",
  moderate: "bg-blue-100 text-blue-700",
  challenging: "bg-orange-100 text-orange-700",
  extreme: "bg-red-100 text-red-700",
};

const TYPES = ["trek","tour","mountaineering","hike","expedition"];
const DIFFICULTIES = ["easy","moderate","challenging","extreme"];

export default function Itineraries() {
  const [filters, setFilters] = useState({ type: "", difficulty: "", page: 1 });
  const [selected, setSelected] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ["itineraries", filters],
    queryFn: () => itineraryAPI.getAll(filters).then(r => r.data),
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-bold text-earth-900 mb-2">Itineraries</h1>
        <p className="text-earth-500">Day-by-day trek plans with <span className="text-peak-600 font-medium">live field reports</span> from local partners on the ground.</p>
      </div>

      <div className="flex flex-wrap gap-3 mb-8 p-4 bg-white rounded-2xl border border-earth-100">
        <Select value={filters.type} onChange={e => setFilters(f => ({ ...f, type: e.target.value, page: 1 }))} className="flex-1 min-w-36">
          <option value="">All types</option>
          {TYPES.map(t => <option key={t} value={t} className="capitalize">{t}</option>)}
        </Select>
        <Select value={filters.difficulty} onChange={e => setFilters(f => ({ ...f, difficulty: e.target.value, page: 1 }))} className="flex-1 min-w-36">
          <option value="">Any difficulty</option>
          {DIFFICULTIES.map(d => <option key={d} value={d} className="capitalize">{d}</option>)}
        </Select>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20"><Spinner size="lg" /></div>
      ) : !data?.data?.length ? (
        <EmptyState icon={Map} title="No itineraries found" description="Check back soon — more routes being added." />
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {data.data.map(item => (
              <div key={item._id} className="card overflow-hidden group cursor-pointer" onClick={() => setSelected(item._id)}>
                <div className="h-48 bg-earth-100 overflow-hidden">
                  {item.coverImage
                    ? <img src={item.coverImage} alt={item.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    : <div className="w-full h-full flex items-center justify-center text-5xl bg-gradient-to-br from-peak-100 to-peak-200">🏔</div>}
                </div>
                <div className="p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <span className={`badge capitalize ${diffColor[item.difficulty]}`}>{item.difficulty}</span>
                    <span className="badge bg-earth-100 text-earth-600 capitalize">{item.type}</span>
                  </div>
                  <h3 className="font-display font-bold text-earth-900 mb-2 line-clamp-2">{item.title}</h3>
                  <div className="flex items-center gap-4 text-sm text-earth-400">
                    <span className="flex items-center gap-1"><Clock size={13} /> {item.duration} days</span>
                    {item.maxAltitude && <span className="flex items-center gap-1"><TrendingUp size={13} /> {item.maxAltitude}</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <Pagination page={filters.page} pages={data?.pagination?.pages || 1}
            onChange={p => setFilters(f => ({ ...f, page: p }))} />
        </>
      )}

      <ItineraryDetailModal itineraryId={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

// ── Detail Modal with real-time field reports ─────────────────────────────
function ItineraryDetailModal({ itineraryId, onClose }) {
  const [expandedDay, setExpandedDay] = useState(null);
  const [reports, setReports]         = useState([]);
  const [liveCount, setLiveCount]     = useState(0);
  const { joinItinerary, leaveItinerary, onFieldReport } = useSocket();

  const { data: itinerary, isLoading } = useQuery({
    queryKey: ["itinerary", itineraryId],
    queryFn: () => itineraryAPI.getById(itineraryId).then(r => r.data.data),
    enabled: !!itineraryId,
  });

  // Load existing field reports for this itinerary
  useEffect(() => {
    if (!itineraryId) return;
    api.get(`/field-reports/itinerary/${itineraryId}`)
      .then(r => setReports(r.data.data || []))
      .catch(() => {});
  }, [itineraryId]);

  // Subscribe to live field report events via semantic SocketContext helpers.
  // joinItinerary/leaveItinerary/onFieldReport own the raw socket entirely —
  // this component never touches socket.on/emit directly.
  useEffect(() => {
    if (!itineraryId) return;
    joinItinerary(itineraryId);

    const handleReport = (report) => {
      setReports(prev => {
        const exists = prev.some(r => r._id === report._id);
        if (exists) return prev.map(r => r._id === report._id ? report : r);
        setLiveCount(c => c + 1);
        return [report, ...prev];
      });
    };

    const unsub = onFieldReport(handleReport);
    return () => { leaveItinerary(itineraryId); unsub(); };
  }, [itineraryId, joinItinerary, leaveItinerary, onFieldReport]);

  if (!itineraryId) return null;

  return (
    <Modal open={!!itineraryId} onClose={() => { onClose(); setExpandedDay(null); setLiveCount(0); }} title="" maxWidth="max-w-4xl">
      {isLoading ? (
        <div className="flex justify-center py-10"><Spinner size="lg" /></div>
      ) : itinerary ? (
        <div>
          {itinerary.coverImage && (
            <div className="-mx-6 -mt-6 mb-6 h-56 overflow-hidden rounded-t-2xl">
              <img src={itinerary.coverImage} alt={itinerary.title} className="w-full h-full object-cover" />
            </div>
          )}

          {/* Header */}
          <div className="flex flex-wrap gap-2 mb-4">
            <span className={`badge capitalize ${diffColor[itinerary.difficulty]}`}>{itinerary.difficulty}</span>
            <span className="badge bg-earth-100 text-earth-600 capitalize">{itinerary.type}</span>
            {itinerary.bestSeason?.map(s => <span key={s} className="badge bg-summit-50 text-summit-700">{s}</span>)}
          </div>
          <h2 className="font-display text-2xl font-bold text-earth-900 mb-2">{itinerary.title}</h2>
          <div className="flex flex-wrap gap-4 text-sm text-earth-500 mb-4">
            <span>📅 {itinerary.duration} days</span>
            {itinerary.maxAltitude && <span>⛰ {itinerary.maxAltitude}</span>}
            {itinerary.startPoint && <span>🚩 Start: {itinerary.startPoint}</span>}
            {itinerary.endPoint && <span>🏁 End: {itinerary.endPoint}</span>}
          </div>
          <p className="text-earth-600 text-sm leading-relaxed mb-6">{itinerary.overview}</p>

          {/* ── LIVE FIELD REPORTS ─────────────────────────────────────── */}
          <LiveReportsFeed reports={reports} liveCount={liveCount} itineraryTitle={itinerary.title} />

          {/* ── DAY BY DAY ────────────────────────────────────────────── */}
          {itinerary.days?.length > 0 && (
            <div className="mt-6">
              <h3 className="font-display text-lg font-bold text-earth-900 mb-3">Day-by-day itinerary</h3>
              <div className="space-y-2">
                {itinerary.days.map(day => (
                  <div key={day.day} className="border border-earth-100 rounded-xl overflow-hidden">
                    <button onClick={() => setExpandedDay(expandedDay === day.day ? null : day.day)}
                      className="w-full flex items-center justify-between p-4 text-left hover:bg-earth-50 transition-colors">
                      <div className="flex items-center gap-3">
                        <span className="w-8 h-8 bg-peak-100 text-peak-700 rounded-lg text-sm font-bold flex items-center justify-center">{day.day}</span>
                        <div>
                          <p className="font-semibold text-earth-900 text-sm">{day.title}</p>
                          {day.altitude && <p className="text-xs text-earth-400">{day.altitude}</p>}
                        </div>
                      </div>
                      {expandedDay === day.day ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </button>
                    {expandedDay === day.day && (
                      <div className="px-4 pb-4 pt-1 border-t border-earth-50 text-sm text-earth-600 space-y-2">
                        {day.description && <p>{day.description}</p>}
                        <div className="flex flex-wrap gap-3 text-xs text-earth-400">
                          {day.distanceKm && <span>📏 {day.distanceKm} km</span>}
                          {day.accommodation && <span>🏕 {day.accommodation}</span>}
                          {day.meals?.length > 0 && <span>🍽 {day.meals.join(", ")}</span>}
                        </div>
                        {day.highlights?.length > 0 && (
                          <ul className="list-disc list-inside text-xs text-earth-500 space-y-0.5">
                            {day.highlights.map((h, i) => <li key={i}>{h}</li>)}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : null}
    </Modal>
  );
}

// ── Live Reports Feed Component ───────────────────────────────────────────
function LiveReportsFeed({ reports, liveCount }) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? reports : reports.slice(0, 4);

  const criticals = reports.filter(r => r.severity === "critical" || r.severity === "high");

  return (
    <div>
      {/* Live indicator header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5">
            <Radio size={15} className="text-red-500" />
            <span className="font-semibold text-earth-900 text-sm">Live Field Reports</span>
            <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
          </div>
          <span className="text-xs text-earth-400">{reports.length} update{reports.length !== 1 ? "s" : ""}</span>
        </div>
        {liveCount > 0 && (
          <span className="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full font-semibold">
            +{liveCount} new
          </span>
        )}
      </div>

      {/* Critical alerts banner */}
      {criticals.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-3 mb-3">
          <div className="flex items-center gap-2 mb-2">
            <AlertCircle size={15} className="text-red-600" />
            <span className="text-xs font-bold text-red-700 uppercase tracking-wide">Critical / High Severity Alerts</span>
          </div>
          <div className="space-y-1.5">
            {criticals.map(r => (
              <div key={r._id} className="text-xs text-red-800">
                <span className="font-semibold">{r.location.name}:</span> {r.title}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Reports list */}
      {reports.length === 0 ? (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-center">
          <CheckCircle size={20} className="text-green-500 mx-auto mb-1" />
          <p className="text-sm text-green-700 font-medium">No alerts for this route</p>
          <p className="text-xs text-green-600">All conditions appear normal as of latest reports.</p>
        </div>
      ) : (
        <>
          <div className="space-y-2 mb-2">
            {visible.map(report => <FieldReportCard key={report._id} report={report} />)}
          </div>
          {reports.length > 4 && (
            <button onClick={() => setShowAll(!showAll)}
              className="w-full text-xs text-peak-600 font-medium py-2 hover:bg-peak-50 rounded-lg transition-colors flex items-center justify-center gap-1">
              <RefreshCw size={12} />
              {showAll ? "Show less" : `Show all ${reports.length} reports`}
            </button>
          )}
        </>
      )}
    </div>
  );
}

function FieldReportCard({ report }) {
  const cfg = TYPE_CONFIG[report.type] || TYPE_CONFIG.general;
  const Icon = cfg.icon;
  const timeAgo = (date) => {
    const diff = (Date.now() - new Date(date)) / 1000;
    if (diff < 60)   return "just now";
    if (diff < 3600) return `${Math.floor(diff/60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff/3600)}h ago`;
    return `${Math.floor(diff/86400)}d ago`;
  };

  return (
    <div className={`${cfg.bg} ${cfg.border} border rounded-xl p-3`}>
      <div className="flex items-start gap-3">
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${cfg.bg} border ${cfg.border}`}>
          <Icon size={15} className={cfg.text} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center flex-wrap gap-1.5 mb-1">
            <span className={`text-xs font-semibold ${cfg.text}`}>{cfg.label}</span>
            <span className={`badge text-xs ${SEVERITY_BADGE[report.severity]}`}>{report.severity}</span>
            {report.isVerified && (
              <span className="badge bg-green-100 text-green-700 text-xs flex items-center gap-0.5">
                <CheckCircle size={9} /> Verified
              </span>
            )}
          </div>
          <p className="font-semibold text-earth-900 text-sm">{report.title}</p>
          <p className="text-earth-600 text-xs mt-0.5 leading-relaxed">{report.description}</p>
          <div className="flex items-center gap-3 mt-1.5 text-xs text-earth-400">
            <span>📍 {report.location.name}</span>
            {report.location.altitude && <span>⛰ {report.location.altitude}</span>}
            <span>{timeAgo(report.createdAt)}</span>
            <span>— {report.reportedBy?.firstName} ({report.partnerType?.replace("Partner","")})</span>
          </div>
        </div>
      </div>
    </div>
  );
}
