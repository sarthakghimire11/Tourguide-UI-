import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../context/AuthContext";
import { liveReportAPI } from "../../../lib/services";
import { Button, Input, Select, Textarea, Badge, Modal, Spinner, EmptyState } from "../../../components/ui/index";
import { Radio, Plus, AlertCircle, X, Image as ImageIcon, MapPin, Calendar, Link as LinkIcon } from "lucide-react";
import toast from "react-hot-toast";

const KEYWORDS = [
  { value: "weather",         label: "Weather report" },
  { value: "seasonal",        label: "Seasonal report" },
  { value: "accidental",      label: "Accidental report" },
  { value: "road_conditions", label: "Road conditions report" },
  { value: "accommodation",   label: "Accommodation report" },
  { value: "cultural",        label: "Cultural report" },
  { value: "natural",         label: "Natural report" },
  { value: "rescue",          label: "Rescue report" },
  { value: "health",          label: "Health report" },
  { value: "awareness",       label: "Awareness report" },
  { value: "promotional",     label: "Promotional report" },
  { value: "other",           label: "Other report" },
];
const KEYWORD_LABEL = Object.fromEntries(KEYWORDS.map(k => [k.value, k.label]));

const DEPARTMENTS = [
  { value: "hotel",          label: "Hotel" },
  { value: "bus_partner",    label: "Bus Partner" },
  { value: "guide",          label: "Guide" },
  { value: "governmental",   label: "Governmental" },
  { value: "local_body",     label: "Local Body" },
  { value: "organisational", label: "Organisational" },
  { value: "media_team",     label: "Media Team" },
  { value: "other",          label: "Other" },
];

const STATUS_BADGE = {
  pending:   { label: "Pending review", color: "bg-yellow-50 text-yellow-700" },
  published: { label: "Published",      color: "bg-green-100 text-green-700" },
  takendown: { label: "Taken down",     color: "bg-red-50 text-red-700" },
};

const MAX_IMAGES = 8;
const DESCRIPTION_LIMIT = 2000;
const todayStr = () => new Date().toISOString().slice(0, 10);

const emptySection = () => ({ keyword: "weather", description: "" });

const emptyForm = (defaultReporterName) => ({
  title: "",
  issueDate: todayStr(),
  effectiveUntil: "",
  department: "",
  reporterName: defaultReporterName,
  locationName: "",
  landmark: "",
  source: "",
});

export default function FieldReportTab() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading]   = useState(false);
  const [viewing, setViewing]   = useState(null);

  const defaultReporterName = `${user?.firstName || ""} ${user?.lastName || ""}`.trim();
  const [form, setForm]         = useState(() => emptyForm(defaultReporterName));
  const [sections, setSections] = useState([emptySection()]);
  const [images, setImages]     = useState([]); // File[]

  const { data: myReports = [], isLoading } = useQuery({
    queryKey: ["myLiveReports"],
    queryFn: () => liveReportAPI.getMy().then(r => r.data.data),
  });

  const resetForm = () => {
    setForm(emptyForm(defaultReporterName));
    setSections([emptySection()]);
    setImages([]);
  };

  const updateField = (key, value) => setForm(f => ({ ...f, [key]: value }));

  const updateSection = (i, key, value) =>
    setSections(prev => prev.map((s, idx) => (idx === i ? { ...s, [key]: value } : s)));

  const addSection = () => setSections(prev => [...prev, emptySection()]);
  const removeSection = (i) => setSections(prev => prev.filter((_, idx) => idx !== i));

  const handleImagePick = (e) => {
    const picked = Array.from(e.target.files || []);
    if (images.length + picked.length > MAX_IMAGES) {
      toast.error(`You can attach up to ${MAX_IMAGES} images.`);
      return;
    }
    setImages(prev => [...prev, ...picked]);
    e.target.value = "";
  };
  const removeImage = (i) => setImages(prev => prev.filter((_, idx) => idx !== i));

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.title || !form.issueDate || !form.effectiveUntil || !form.reporterName || !form.locationName) {
      toast.error("Please fill in every required field.");
      return;
    }
    if (new Date(form.effectiveUntil) < new Date(form.issueDate)) {
      toast.error("Till effected date can't be before the issue date.");
      return;
    }
    const cleanSections = sections
      .map(s => ({ keyword: s.keyword, description: s.description.trim() }))
      .filter(s => s.description.length > 0);
    if (cleanSections.length === 0) {
      toast.error("Add at least one keyword with a description.");
      return;
    }

    const fd = new FormData();
    fd.append("title", form.title);
    fd.append("issueDate", form.issueDate);
    fd.append("effectiveUntil", form.effectiveUntil);
    if (form.department) fd.append("department", form.department);
    fd.append("reporterName", form.reporterName);
    fd.append("locationName", form.locationName);
    if (form.landmark) fd.append("landmark", form.landmark);
    if (form.source)   fd.append("source", form.source);
    fd.append("sections", JSON.stringify(cleanSections));
    images.forEach(file => fd.append("images", file));

    try {
      setLoading(true);
      await liveReportAPI.create(fd);
      toast.success("Report submitted — an admin will review it before it goes live.");
      qc.invalidateQueries({ queryKey: ["myLiveReports"] });
      setShowForm(false);
      resetForm();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to submit report.");
    } finally { setLoading(false); }
  };

  return (
    <div>
      {/* Explainer */}
      <div className="bg-gradient-to-r from-peak-50 to-blue-50 border border-peak-100 rounded-2xl p-5 mb-6">
        <div className="flex items-center gap-2 mb-2">
          <Radio size={18} className="text-red-500" />
          <span className="font-semibold text-earth-900">Live reporting</span>
          <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
        </div>
        <p className="text-sm text-earth-600 leading-relaxed">
          Submit a live report — weather, road conditions, accidents, rescue, health, cultural events, and more.
          An admin reviews and publishes it before tourists can see it in the Live Reports feed.
        </p>
      </div>

      <Button onClick={() => setShowForm(true)} className="flex items-center gap-2 mb-6">
        <Plus size={17} /> Post a live report
      </Button>

      {/* My recent reports */}
      {isLoading ? <div className="flex justify-center py-10"><Spinner /></div>
        : myReports.length === 0
        ? <EmptyState icon={AlertCircle} title="No live reports yet" description="Submit your first report — it'll appear here once you do." />
        : (
          <div className="space-y-3">
            <p className="text-sm font-medium text-earth-500 mb-2">Your recent reports</p>
            {myReports.map(r => {
              const sb = STATUS_BADGE[r.status] || STATUS_BADGE.pending;
              return (
                <button key={r._id} onClick={() => setViewing(r)}
                  className="card p-4 w-full text-left hover:border-peak-300 transition-colors flex gap-3">
                  {r.images?.[0] && (
                    <img src={r.images[0]} alt="" className="w-16 h-16 rounded-xl object-cover shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      {r.sections?.slice(0, 3).map((s, i) => (
                        <span key={i} className="badge text-xs bg-peak-50 text-peak-700">{KEYWORD_LABEL[s.keyword] || s.keyword}</span>
                      ))}
                      <span className={`badge text-xs ${sb.color}`}>{sb.label}</span>
                    </div>
                    <p className="font-semibold text-earth-900 text-sm truncate">{r.title}</p>
                    <p className="text-xs text-earth-500 mt-0.5">📍 {r.location?.name}</p>
                  </div>
                  <p className="text-xs text-earth-400 shrink-0">{new Date(r.issueDate).toLocaleDateString()}</p>
                </button>
              );
            })}
          </div>
        )
      }

      {/* Post report modal */}
      <Modal open={showForm} onClose={() => setShowForm(false)} title="Post a live report" maxWidth="max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-5">
          <Input label="Title of report *" value={form.title} onChange={e => updateField("title", e.target.value)}
            placeholder="e.g. Heavy snowfall closes Thorong La Pass" required />

          <div className="grid grid-cols-2 gap-3">
            <Input type="date" label="Issue date *" value={form.issueDate} onChange={e => updateField("issueDate", e.target.value)} required />
            <Input type="date" label="Till effected date *" value={form.effectiveUntil} min={form.issueDate}
              onChange={e => updateField("effectiveUntil", e.target.value)} required />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Select label="Department (optional)" value={form.department} onChange={e => updateField("department", e.target.value)}>
              <option value="">— None —</option>
              {DEPARTMENTS.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
            </Select>
            <Input label="Name of reporter *" value={form.reporterName} onChange={e => updateField("reporterName", e.target.value)} required />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input label="Location *" value={form.locationName} onChange={e => updateField("locationName", e.target.value)}
              placeholder="e.g. Namche Bazaar" required />
            <Input label="Important landmark (optional)" value={form.landmark} onChange={e => updateField("landmark", e.target.value)}
              placeholder="e.g. Everest Base Camp" />
          </div>

          {/* Keyword + description sections */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="label mb-0">Keyword & description *</label>
              <button type="button" onClick={addSection}
                className="text-xs font-medium text-peak-600 hover:text-peak-700 flex items-center gap-1">
                <Plus size={13} /> Add another keyword
              </button>
            </div>
            <div className="space-y-3">
              {sections.map((s, i) => (
                <div key={i} className="border border-earth-200 rounded-xl p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <Select value={s.keyword} onChange={e => updateSection(i, "keyword", e.target.value)} className="flex-1">
                      {KEYWORDS.map(k => <option key={k.value} value={k.value}>{k.label}</option>)}
                    </Select>
                    {sections.length > 1 && (
                      <button type="button" onClick={() => removeSection(i)} className="p-2 rounded-lg hover:bg-red-50 text-red-400 shrink-0">
                        <X size={16} />
                      </button>
                    )}
                  </div>
                  <Textarea rows={3} value={s.description} maxLength={DESCRIPTION_LIMIT}
                    onChange={e => updateSection(i, "description", e.target.value)}
                    placeholder="Describe this — conditions, exact impact, what tourists should know..." />
                  <p className="text-right text-[11px] text-earth-400">{s.description.length}/{DESCRIPTION_LIMIT}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Images */}
          <div>
            <label className="label flex items-center gap-1.5"><ImageIcon size={14} /> Incidental images (optional, up to {MAX_IMAGES})</label>
            <input type="file" accept="image/*" multiple onChange={handleImagePick}
              className="block w-full text-sm text-earth-500 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-peak-50 file:text-peak-700 file:text-sm file:font-medium hover:file:bg-peak-100" />
            {images.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {images.map((file, i) => (
                  <div key={i} className="relative w-16 h-16">
                    <img src={URL.createObjectURL(file)} alt="" className="w-16 h-16 rounded-lg object-cover" />
                    <button type="button" onClick={() => removeImage(i)}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center">
                      <X size={11} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <Input label="Source (optional)" value={form.source} onChange={e => updateField("source", e.target.value)}
            placeholder="Link or reference backing this report" />

          <div className="flex gap-3">
            <Button type="button" variant="secondary" onClick={() => setShowForm(false)} className="flex-1">Cancel</Button>
            <Button type="submit" loading={loading} className="flex-1">Submit report</Button>
          </div>
        </form>
      </Modal>

      {/* View submitted report */}
      <Modal open={!!viewing} onClose={() => setViewing(null)} title={viewing?.title || ""} maxWidth="max-w-2xl">
        {viewing && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`badge text-xs ${(STATUS_BADGE[viewing.status] || STATUS_BADGE.pending).color}`}>
                {(STATUS_BADGE[viewing.status] || STATUS_BADGE.pending).label}
              </span>
              {viewing.department && <Badge label={DEPARTMENTS.find(d => d.value === viewing.department)?.label || viewing.department} />}
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm text-earth-600">
              <p className="flex items-center gap-1.5"><Calendar size={14} /> Issued {new Date(viewing.issueDate).toLocaleDateString()}</p>
              <p className="flex items-center gap-1.5"><Calendar size={14} /> Effective till {new Date(viewing.effectiveUntil).toLocaleDateString()}</p>
              <p className="flex items-center gap-1.5"><MapPin size={14} /> {viewing.location?.name}{viewing.location?.landmark ? ` · ${viewing.location.landmark}` : ""}</p>
              <p>Reported by {viewing.reporterName}</p>
            </div>
            {viewing.images?.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {viewing.images.map((src, i) => <img key={i} src={src} alt="" className="w-full h-24 object-cover rounded-lg" />)}
              </div>
            )}
            <div className="space-y-3">
              {viewing.sections?.map((s, i) => (
                <div key={i}>
                  <p className="text-xs font-semibold text-peak-700 uppercase mb-1">{KEYWORD_LABEL[s.keyword] || s.keyword}</p>
                  <p className="text-sm text-earth-700 leading-relaxed whitespace-pre-wrap">{s.description}</p>
                </div>
              ))}
            </div>
            {viewing.source && (
              <p className="text-xs text-earth-500 flex items-center gap-1.5">
                <LinkIcon size={12} /> Source: {viewing.source}
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
