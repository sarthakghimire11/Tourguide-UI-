import { useState } from "react";
import { PlusCircle, X, Trash2, ShieldCheck, ShieldAlert } from "lucide-react";
import { Input, Select, Textarea, Button } from "../../../components/ui/index";


export const ROLE_LABELS = {
  "trekking":        " Trekking",
  "mountaineering":  " Mountaineering",
  "hiking":          " Hiking",
  "porter":          " Porter",
  "videography":     " Videography",
  "luggage-carrier": " Luggage Carrier",
  "tour-planner":    " Tour Planner",
  "city-guide":      " City Guide",
  "cultural-guide":  " Cultural Guide",
  "cycling":         " Cycling",
  "moto-riding":     " Moto Riding",
  "content-helper":  " Content Helper",
  "adventurous":     " Adventurous",
  "heritage-guide":  " Heritage Guide",
};
export const GUIDE_ROLES = Object.keys(ROLE_LABELS);

const emptyDegree = () => ({ title: "", institution: "", year: "" });
const emptyExperience = () => ({ title: "", organization: "", years: "", description: "" });

export default function GuideForm({ editing, onSubmit, onClose, loading }) {
  const e = editing || {};

  const [roles, setRoles]               = useState(e.roles || []);
  const [pricingType, setPricingType]   = useState(e.pricingType || "per-day");
  const [languages, setLanguages]       = useState(e.languages || []);
  const [langInput, setLangInput]       = useState("");
  const [degrees, setDegrees]           = useState(e.degrees?.length ? e.degrees : []);
  const [degreeForm, setDegreeForm]     = useState(emptyDegree());
  const [experienceEntries, setExperienceEntries] = useState(e.experienceEntries?.length ? e.experienceEntries : []);
  const [experienceForm, setExperienceForm]        = useState(emptyExperience());
  const [serviceAreasRaw, setServiceAreasRaw]      = useState(e.serviceAreas?.join(", ") || "");

  const toggleRole = (key) =>
    setRoles((prev) => (prev.includes(key) ? prev.filter((r) => r !== key) : [...prev, key]));

  const addLang = () => {
    if (langInput.trim()) {
      setLanguages((l) => [...l, langInput.trim()]);
      setLangInput("");
    }
  };

  const addDegree = () => {
    if (!degreeForm.title.trim()) return;
    setDegrees((d) => [...d, { ...degreeForm }]);
    setDegreeForm(emptyDegree());
  };
  const removeDegree = (i) => setDegrees((d) => d.filter((_, j) => j !== i));

  const addExperience = () => {
    if (!experienceForm.title.trim()) return;
    setExperienceEntries((x) => [...x, { ...experienceForm }]);
    setExperienceForm(emptyExperience());
  };
  const removeExperience = (i) => setExperienceEntries((x) => x.filter((_, j) => j !== i));

  const handleSubmit = (ev) => {
    ev.preventDefault();
    const fd = new FormData(ev.target);

    if (!roles.length) { alert("Select at least one guiding role."); return; }
    if (!fd.get("contactNumber") && !fd.get("contactEmail")) {
      alert("Provide a contact number or a contact email."); return;
    }
    if (!editing) {
      const degreeFiles = fd.getAll("degreeImages").filter((f) => f && f.size > 0);
      if (!degreeFiles.length) {
        alert("Upload at least one degree/certificate image — this is required for admin verification.");
        return;
      }
    }

    fd.set("roles", JSON.stringify(roles));
    fd.set("pricingType", pricingType);
    fd.set("languages", JSON.stringify(languages));
    fd.set("degrees", JSON.stringify(degrees));
    fd.set("experienceEntries", JSON.stringify(experienceEntries));
    fd.set("serviceAreas", JSON.stringify(
      serviceAreasRaw.split(",").map((s) => s.trim()).filter(Boolean)
    ));

    onSubmit(fd);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-h-[80vh] overflow-y-auto pr-1">

      {editing && (
        <div className={`flex items-center gap-2 text-sm rounded-xl px-4 py-2.5 ${
          editing.isVerified ? "bg-green-50 text-green-700" : "bg-yellow-50 text-yellow-700"
        }`}>
          {editing.isVerified ? <ShieldCheck size={16}/> : <ShieldAlert size={16}/>}
          {editing.isVerified
            ? "Your degree documents are verified."
            : "Verification pending — admin is reviewing your degree documents."}
        </div>
      )}

      
      <section>
        <h3 className="font-semibold text-earth-800 text-sm mb-3 pb-1 border-b border-earth-100">Basic Information</h3>
        <div className="space-y-3">
          <Input label="Full name *" name="fullName" defaultValue={e.fullName} required />
          <Input label="Date of birth *" name="dateOfBirth" type="date"
            defaultValue={e.dateOfBirth ? e.dateOfBirth.slice(0, 10) : ""}
            max={new Date().toISOString().split("T")[0]} required />
          <Textarea label="Bio *" name="bio" rows={2} defaultValue={e.bio}
            placeholder="A short one or two line bio, e.g. 'Everest region trekking guide, 8 years on the trail.'" required />
          <Textarea label="Description *" name="description" rows={4} defaultValue={e.description}
            placeholder="Introduce yourself to travellers — your story, style of guiding, what makes you a good fit..." required />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Contact number" name="contactNumber" defaultValue={e.contactNumber} placeholder="+977 98XXXXXXXX" />
            <Input label="Contact email" name="contactEmail" defaultValue={e.contactEmail} placeholder="you@example.com" />
          </div>
          <p className="text-xs text-earth-400 -mt-1">Provide at least one — phone or email.</p>
        </div>
      </section>

      
      <section>
        <h3 className="font-semibold text-earth-800 text-sm mb-3 pb-1 border-b border-earth-100">
          Guiding Roles * <span className="font-normal text-earth-400">(select all that apply)</span>
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {GUIDE_ROLES.map((r) => (
            <label key={r}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl border cursor-pointer transition-all text-sm ${
                roles.includes(r)
                  ? "bg-peak-50 border-peak-400 text-peak-800 font-medium"
                  : "bg-white border-earth-200 text-earth-600 hover:border-earth-300"
              }`}>
              <input type="checkbox" className="hidden" checked={roles.includes(r)} onChange={() => toggleRole(r)} />
              <span className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                roles.includes(r) ? "bg-peak-600 border-peak-600" : "border-earth-300"
              }`}>
                {roles.includes(r) && <span className="text-white text-[10px] font-bold">✓</span>}
              </span>
              {ROLE_LABELS[r]}
            </label>
          ))}
        </div>
        {!roles.length && <p className="text-xs text-red-400 mt-2">Select at least one role.</p>}
      </section>

    
      <section>
        <h3 className="font-semibold text-earth-800 text-sm mb-3 pb-1 border-b border-earth-100">Pricing</h3>
        <div className="flex gap-2 mb-3">
          {[
            { key: "per-day", label: "Per day" },
            { key: "package", label: "Package" },
          ].map((opt) => (
            <button key={opt.key} type="button" onClick={() => setPricingType(opt.key)}
              className={`flex-1 px-4 py-2.5 rounded-xl border text-sm font-medium transition-colors ${
                pricingType === opt.key
                  ? "bg-peak-600 border-peak-600 text-white"
                  : "bg-white border-earth-200 text-earth-600 hover:border-earth-300"
              }`}>
              {opt.label}
            </button>
          ))}
        </div>
        {pricingType === "per-day" ? (
          <Input label="Rate per day (NPR) *" name="ratesPerDay" type="number" min="0"
            defaultValue={e.ratesPerDay} required={pricingType === "per-day"} />
        ) : (
          <div className="space-y-3">
            <Input label="Package price (NPR) *" name="packagePrice" type="number" min="0"
              defaultValue={e.packagePrice} required={pricingType === "package"} />
            <Textarea label="What's included in the package" name="packageDetails" rows={2}
              defaultValue={e.packageDetails} placeholder="e.g. 7-day Annapurna circuit, all meals & permits included" />
          </div>
        )}
      </section>

      
      <section>
        <h3 className="font-semibold text-earth-800 text-sm mb-3 pb-1 border-b border-earth-100">Languages Spoken</h3>
        <div className="flex gap-2 mb-2">
          <input value={langInput} onChange={(ev) => setLangInput(ev.target.value)}
            placeholder="e.g. English, Nepali, Japanese" className="input-field flex-1"
            onKeyDown={(ev) => { if (ev.key === "Enter") { ev.preventDefault(); addLang(); } }} />
          <Button type="button" variant="secondary" size="sm" onClick={addLang}>Add</Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {languages.map((l, i) => (
            <span key={i} className="flex items-center gap-1 bg-peak-100 text-peak-700 text-xs px-2.5 py-1 rounded-full">
              {l}
              <button type="button" onClick={() => setLanguages((p) => p.filter((_, j) => j !== i))}><X size={12}/></button>
            </span>
          ))}
        </div>
      </section>

      
      <section>
        <h3 className="font-semibold text-earth-800 text-sm mb-3 pb-1 border-b border-earth-100">Degrees &amp; Qualifications</h3>
        <div className="space-y-2 mb-3 p-3 bg-earth-50 rounded-xl">
          <div className="grid grid-cols-3 gap-2">
            <input placeholder="Degree/cert *  e.g. +2, BBLM" value={degreeForm.title}
              onChange={(ev) => setDegreeForm((f) => ({ ...f, title: ev.target.value }))} className="input-field text-sm" />
            <input placeholder="Institution" value={degreeForm.institution}
              onChange={(ev) => setDegreeForm((f) => ({ ...f, institution: ev.target.value }))} className="input-field text-sm" />
            <input placeholder="Year" type="number" value={degreeForm.year}
              onChange={(ev) => setDegreeForm((f) => ({ ...f, year: ev.target.value }))} className="input-field text-sm" />
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={addDegree} className="flex items-center gap-1">
            <PlusCircle size={14}/> Add degree
          </Button>
        </div>
        {degrees.length > 0 && (
          <div className="space-y-1.5">
            {degrees.map((d, i) => (
              <div key={i} className="flex items-center justify-between bg-white border border-earth-100 rounded-lg px-3 py-2 text-xs">
                <span><strong>{d.title}</strong>{d.institution ? ` — ${d.institution}` : ""}{d.year ? ` (${d.year})` : ""}</span>
                <button type="button" onClick={() => removeDegree(i)}><X size={12} className="text-red-400"/></button>
              </div>
            ))}
          </div>
        )}
      </section>

      
      <section>
        <h3 className="font-semibold text-earth-800 text-sm mb-3 pb-1 border-b border-earth-100">Experience</h3>
        <div className="space-y-2 mb-3 p-3 bg-earth-50 rounded-xl">
          <div className="grid grid-cols-2 gap-2">
            <input placeholder="Role/title *  e.g. Lead trekking guide" value={experienceForm.title}
              onChange={(ev) => setExperienceForm((f) => ({ ...f, title: ev.target.value }))} className="input-field text-sm" />
            <input placeholder="Organization" value={experienceForm.organization}
              onChange={(ev) => setExperienceForm((f) => ({ ...f, organization: ev.target.value }))} className="input-field text-sm" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input placeholder="Years" type="number" min="0" value={experienceForm.years}
              onChange={(ev) => setExperienceForm((f) => ({ ...f, years: ev.target.value }))} className="input-field text-sm" />
            <input placeholder="Brief description" value={experienceForm.description}
              onChange={(ev) => setExperienceForm((f) => ({ ...f, description: ev.target.value }))} className="input-field text-sm col-span-2" />
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={addExperience} className="flex items-center gap-1">
            <PlusCircle size={14}/> Add experience
          </Button>
        </div>
        {experienceEntries.length > 0 && (
          <div className="space-y-1.5">
            {experienceEntries.map((x, i) => (
              <div key={i} className="flex items-center justify-between bg-white border border-earth-100 rounded-lg px-3 py-2 text-xs">
                <span>
                  <strong>{x.title}</strong>{x.organization ? ` — ${x.organization}` : ""}{x.years ? ` · ${x.years} yr(s)` : ""}
                  {x.description ? <span className="block text-earth-400 mt-0.5">{x.description}</span> : null}
                </span>
                <button type="button" onClick={() => removeExperience(i)}><X size={12} className="text-red-400 shrink-0 ml-2"/></button>
              </div>
            ))}
          </div>
        )}
      </section>

     
      <section>
        <h3 className="font-semibold text-earth-800 text-sm mb-3 pb-1 border-b border-earth-100">Availability</h3>
        <div className="space-y-3">
          <Select label="Availability" name="availability" defaultValue={e.availability || "available"}>
            <option value="available">Available</option>
            <option value="partially-available">Partially available</option>
            <option value="unavailable">Unavailable</option>
          </Select>
          <div>
            <label className="label">Service areas (comma-separated)</label>
            <input value={serviceAreasRaw} onChange={(ev) => setServiceAreasRaw(ev.target.value)}
              placeholder="e.g. Everest Region, Annapurna" className="input-field" />
          </div>
        </div>
      </section>

      
      <section>
        <h3 className="font-semibold text-earth-800 text-sm mb-3 pb-1 border-b border-earth-100">Photos &amp; Documents</h3>
        <div className="space-y-4">
          <div>
            <label className="label">🧑 Profile photo</label>
            <input type="file" name="profileImage" accept="image/*"
              className="input-field file:mr-3 file:py-1.5 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-peak-50 file:text-peak-700 hover:file:bg-peak-100" />
            {editing?.profileImage && (
              <img src={editing.profileImage} alt="current profile" className="mt-2 h-20 w-20 rounded-xl object-cover"/>
            )}
          </div>
          <div>
            <label className="label">
              🎓 Degree / certificate images {editing ? "" : "*"}
              <span className="text-earth-400 font-normal"> (multiple allowed — required for admin verification)</span>
            </label>
            <input type="file" name="degreeImages" accept="image/*" multiple required={!editing}
              className="input-field file:mr-3 file:py-1.5 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-summit-100 file:text-summit-800 hover:file:bg-summit-200" />
            {editing?.degreeImages?.length > 0 && (
              <>
                <p className="text-xs text-earth-400 mt-2 mb-1">Already on file ({editing.degreeImages.length}). New uploads are added to this list.</p>
                <div className="flex gap-2 flex-wrap">
                  {editing.degreeImages.map((img, i) => (
                    <img key={i} src={img} alt="" className="h-16 w-16 rounded-lg object-cover border border-earth-200"/>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Submit */}
      <div className="flex gap-3 pt-2 sticky bottom-0 bg-white py-3">
        <Button type="button" variant="secondary" onClick={onClose} className="flex-1">Cancel</Button>
        <Button type="submit" loading={loading} className="flex-1">
          {editing ? "Save changes" : "Create guide profile"}
        </Button>
      </div>
    </form>
  );
}
