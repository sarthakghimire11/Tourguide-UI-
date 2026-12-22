import { Select } from "../../../../components/ui";

export default function BookingFilters({ filters, onChange }) {
  const set = (k, v) => onChange({ ...filters, [k]: v, page: 1 });
  return (
    <div className="flex flex-wrap gap-3 mb-5">
      <Select value={filters.status} onChange={e => set("status", e.target.value)} className="min-w-36">
        <option value="">All statuses</option>
        {["pending","confirmed","completed","cancelled"].map(s =>
          <option key={s} value={s} className="capitalize">{s}</option>
        )}
      </Select>
      <Select value={filters.serviceType} onChange={e => set("serviceType", e.target.value)} className="min-w-36">
        <option value="">All types</option>
        {["hotel","transport","rental","guide"].map(t =>
          <option key={t} value={t} className="capitalize">{t}</option>
        )}
      </Select>
    </div>
  );
}
