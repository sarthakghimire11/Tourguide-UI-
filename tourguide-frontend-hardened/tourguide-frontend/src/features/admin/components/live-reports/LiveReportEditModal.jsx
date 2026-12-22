import { useState } from "react";
import { Modal, Input, Select, Textarea, Button } from "../../../../components/ui";
import { Image as ImageIcon, Plus, X } from "lucide-react";
import { liveReportAPI } from "../../../live-reports/api/live-report.api";
import toast from "react-hot-toast";

const KEYWORDS = [
  { value: "weather", label: "Weather" },
  { value: "seasonal", label: "Seasonal" },
  { value: "accidental", label: "Accidental" },
  { value: "road_conditions", label: "Road conditions" },
  { value: "accommodation", label: "Accommodation" },
  { value: "cultural", label: "Cultural" },
  { value: "natural", label: "Natural" },
  { value: "rescue", label: "Rescue" },
  { value: "health", label: "Health" },
  { value: "awareness", label: "Awareness" },
  { value: "promotional", label: "Promotional" },
  { value: "other", label: "Other" },
];

const DEPARTMENTS = [
  { value: "hotel", label: "Hotel" },
  { value: "bus_partner", label: "Bus Partner" },
  { value: "guide", label: "Guide" },
  { value: "governmental", label: "Governmental" },
  { value: "local_body", label: "Local Body" },
  { value: "organisational", label: "Organisational" },
  { value: "media_team", label: "Media Team" },
  { value: "other", label: "Other" },
];

const DESCRIPTION_LIMIT = 2000;

export default function LiveReportEditModal({ report, onClose }) {
  const [form, setForm] = useState(() => ({
    title: report?.title || "",
    issueDate: report?.issueDate ? report.issueDate.slice(0, 10) : "",
    effectiveUntil: report?.effectiveUntil ? report.effectiveUntil.slice(0, 10) : "",
    department: report?.department || "",
    reporterName: report?.reporterName || "",
    locationName: report?.location?.name || "",
    landmark: report?.location?.landmark || "",
    source: report?.source || "",
  }));

  const [sections, setSections] = useState(() =>
    report?.sections?.length
      ? report.sections.map((s) => ({ keyword: s.keyword || "other", description: s.description || "" }))
      : [{ keyword: "weather", description: "" }]
  );

  const [existingImages, setExistingImages] = useState(report?.images || []);
  const [newImages, setNewImages] = useState([]);
  const [saving, setSaving] = useState(false);

  if (!report) return null;

  const updateField = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));

  const updateSection = (index, key, value) =>
    setSections((current) =>
      current.map((section, i) =>
        i === index ? { ...section, [key]: value } : section
      )
    );

  const addSection = () =>
    setSections((current) => [
      ...current,
      { keyword: "weather", description: "" },
    ]);

  const removeSection = (index) =>
    setSections((current) => current.filter((_, i) => i !== index));

  const removeExistingImage = (index) =>
    setExistingImages((current) => current.filter((_, i) => i !== index));

  const removeNewImage = (index) =>
    setNewImages((current) => current.filter((_, i) => i !== index));

  const handleNewImages = (event) => {
    const picked = Array.from(event.target.files || []);

    if (existingImages.length + newImages.length + picked.length > 8) {
      toast.error("Up to 8 images total.");
      event.target.value = "";
      return;
    }

    setNewImages((current) => [...current, ...picked]);
    event.target.value = "";
  };

  const handleSave = async () => {
    const cleanSections = sections
      .map((section) => ({
        keyword: section.keyword,
        description: section.description.trim(),
      }))
      .filter((section) => section.description.length > 0);

    if (!cleanSections.length) {
      toast.error("At least one keyword and description is required.");
      return;
    }

    if (form.effectiveUntil && form.issueDate && form.effectiveUntil < form.issueDate) {
      toast.error("Effective-until date cannot be before issue date.");
      return;
    }

    const fd = new FormData();
    fd.append("title", form.title.trim());
    fd.append("issueDate", form.issueDate);
    fd.append("effectiveUntil", form.effectiveUntil);
    fd.append("department", form.department);
    fd.append("reporterName", form.reporterName.trim());
    fd.append("locationName", form.locationName.trim());
    fd.append("landmark", form.landmark.trim());
    fd.append("source", form.source.trim());
    fd.append("sections", JSON.stringify(cleanSections));
    fd.append("existingImages", JSON.stringify(existingImages));
    newImages.forEach((file) => fd.append("images", file));

    try {
      setSaving(true);
      await liveReportAPI.update(report._id, fd);
      toast.success("Live report updated.");
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not save changes.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Edit live report"
      maxWidth="max-w-3xl"
    >
      <div className="space-y-5">
        <div className="rounded-xl bg-earth-50 border border-earth-100 px-4 py-3">
          <p className="text-xs text-earth-400 uppercase tracking-wide">Current status</p>
          <p className="font-medium text-earth-800 capitalize mt-0.5">
            {report.status || "pending"}
          </p>
        </div>

        <Input
          label="Title"
          value={form.title}
          onChange={(e) => updateField("title", e.target.value)}
          required
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            type="date"
            label="Issue date"
            value={form.issueDate}
            onChange={(e) => updateField("issueDate", e.target.value)}
          />
          <Input
            type="date"
            label="Effective until"
            value={form.effectiveUntil}
            onChange={(e) => updateField("effectiveUntil", e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Select
            label="Department"
            value={form.department}
            onChange={(e) => updateField("department", e.target.value)}
          >
            <option value="">— None —</option>
            {DEPARTMENTS.map((department) => (
              <option key={department.value} value={department.value}>
                {department.label}
              </option>
            ))}
          </Select>

          <Input
            label="Reporter name"
            value={form.reporterName}
            onChange={(e) => updateField("reporterName", e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="Location"
            value={form.locationName}
            onChange={(e) => updateField("locationName", e.target.value)}
          />
          <Input
            label="Important landmark"
            value={form.landmark}
            onChange={(e) => updateField("landmark", e.target.value)}
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="label mb-0">Keywords & descriptions</label>
            <button
              type="button"
              onClick={addSection}
              className="text-xs font-medium text-peak-600 hover:text-peak-700 flex items-center gap-1"
            >
              <Plus size={13} /> Add keyword
            </button>
          </div>

          <div className="space-y-3">
            {sections.map((section, index) => (
              <div
                key={index}
                className="border border-earth-200 rounded-xl p-3 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <Select
                    value={section.keyword}
                    onChange={(e) =>
                      updateSection(index, "keyword", e.target.value)
                    }
                    className="flex-1"
                  >
                    {KEYWORDS.map((keyword) => (
                      <option key={keyword.value} value={keyword.value}>
                        {keyword.label}
                      </option>
                    ))}
                  </Select>

                  {sections.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeSection(index)}
                      className="p-2 rounded-lg hover:bg-red-50 text-red-400"
                      title="Remove keyword"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>

                <Textarea
                  rows={4}
                  value={section.description}
                  maxLength={DESCRIPTION_LIMIT}
                  onChange={(e) =>
                    updateSection(index, "description", e.target.value)
                  }
                  placeholder="Write the information visitors should see..."
                />

                <p className="text-right text-[11px] text-earth-400">
                  {section.description.length}/{DESCRIPTION_LIMIT}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div>
          <label className="label flex items-center gap-1.5">
            <ImageIcon size={14} /> Images
          </label>

          {(existingImages.length > 0 || newImages.length > 0) && (
            <div className="flex flex-wrap gap-2 mb-3">
              {existingImages.map((src, index) => (
                <div key={`existing-${index}`} className="relative w-20 h-20">
                  <img
                    src={src}
                    alt=""
                    className="w-20 h-20 rounded-lg object-cover border border-earth-200"
                  />
                  <button
                    type="button"
                    onClick={() => removeExistingImage(index)}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center"
                    title="Remove image"
                  >
                    <X size={11} />
                  </button>
                </div>
              ))}

              {newImages.map((file, index) => (
                <div key={`new-${index}`} className="relative w-20 h-20">
                  <img
                    src={URL.createObjectURL(file)}
                    alt=""
                    className="w-20 h-20 rounded-lg object-cover border border-peak-200"
                  />
                  <button
                    type="button"
                    onClick={() => removeNewImage(index)}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center"
                    title="Remove image"
                  >
                    <X size={11} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <input
            type="file"
            accept="image/*"
            multiple
            onChange={handleNewImages}
            className="block w-full text-sm text-earth-500 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-peak-50 file:text-peak-700 file:text-sm file:font-medium"
          />

          <p className="text-xs text-earth-400 mt-1">
            Maximum 8 images total. Removing an existing image removes it from the report.
          </p>
        </div>

        <Input
          label="Source"
          value={form.source}
          onChange={(e) => updateField("source", e.target.value)}
          placeholder="Optional source or reference"
        />

        <div className="flex gap-3 border-t border-earth-100 pt-5">
          <Button
            variant="secondary"
            onClick={onClose}
            className="flex-1"
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            loading={saving}
            onClick={handleSave}
            className="flex-1"
          >
            Save changes
          </Button>
        </div>
      </div>
    </Modal>
  );
}
