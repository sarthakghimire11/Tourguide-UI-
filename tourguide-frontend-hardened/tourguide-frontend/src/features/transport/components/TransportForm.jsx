import { useState } from "react";
import { PlusCircle, Trash2, X } from "lucide-react";
import { Input, Select, Button } from "../../../components/ui/index";

const DAYS = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const VEHICLE_TYPES = ["bus","jeep","van","car","helicopter","microbus"];

const FEATURES_LIST = [
  { key:"ac",                   label:"❄️ Air Conditioning"  },
  { key:"wifi",                 label:"📶 WiFi"              },
  { key:"usb-charging",         label:"🔌 USB Charging"      },
  { key:"reclining-seats",      label:"💺 Reclining Seats"   },
  { key:"restroom",             label:"🚻 Restroom"          },
  { key:"tv-screen",            label:"📺 TV Screen"         },
  { key:"drinking-water",       label:"💧 Drinking Water"    },
  { key:"blanket",              label:"🛏 Blanket"           },
  { key:"luggage-space",        label:"🧳 Luggage Space"     },
  { key:"wheelchair-accessible",label:"♿ Wheelchair Access" },
];

const emptySchedule = () => ({
  label: "", departureTime: "06:00", arrivalTime: "14:00",
  estimatedHours: 8, days: ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"],
  totalSeats: 30, availableSeats: 30, priceOneWay: 0, priceRoundTrip: 0,
});

export default function TransportForm({ editing, onSubmit, onClose, loading }) {
  const e = editing || {};
  const [features,  setFeatures]  = useState(e.features  || []);
  const [schedules, setSchedules] = useState(
    e.schedules?.length ? e.schedules : [emptySchedule()]
  );

  const toggleFeature = (key) =>
    setFeatures(p => p.includes(key) ? p.filter(f => f!==key) : [...p, key]);

  const addSchedule    = () => setSchedules(p => [...p, emptySchedule()]);
  const removeSchedule = (i) => setSchedules(p => p.filter((_,j) => j!==i));

  const updateSchedule = (i, field, value) =>
    setSchedules(p => p.map((s,j) => j===i ? {...s, [field]: value} : s));

  const toggleDay = (i, day) => {
    const s = schedules[i];
    const days = s.days.includes(day) ? s.days.filter(d=>d!==day) : [...s.days, day];
    updateSchedule(i, "days", days);
  };

  const handleSubmit = (ev) => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    fd.set("features",  JSON.stringify(features));
    fd.set("schedules", JSON.stringify(schedules));
    onSubmit(fd);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-h-[80vh] overflow-y-auto pr-1">

      <section>
        <h3 className="font-semibold text-earth-800 text-sm mb-3 pb-1 border-b border-earth-100">Vehicle Info</h3>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Select label="Vehicle type *" name="type" defaultValue={e.type || "bus"} required>
              {VEHICLE_TYPES.map(t => <option key={t} value={t} className="capitalize">{t.charAt(0).toUpperCase()+t.slice(1)}</option>)}
            </Select>
            <Input label="Vehicle / Service name *" name="vehicleName" defaultValue={e.vehicleName} required
              placeholder="e.g. Greenline Bus" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Registration number *" name="registrationNumber" defaultValue={e.registrationNumber} required
              placeholder="e.g. BA 1 KHA 1234" />
            <Input label="Total capacity (seats) *" name="totalCapacity" type="number" min="1"
              defaultValue={e.totalCapacity || e.capacity} required />
          </div>
        </div>
      </section>

      <section>
        <h3 className="font-semibold text-earth-800 text-sm mb-3 pb-1 border-b border-earth-100">Route</h3>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Input label="From *" name="from" defaultValue={e.route?.from} required placeholder="Kathmandu" />
            <Input label="To *"   name="to"   defaultValue={e.route?.to}   required placeholder="Pokhara" />
          </div>
          <div>
            <Input label="Via stops" name="viaStops"
              defaultValue={e.route?.viaStops?.join(" ")} placeholder="e.g. Mugling Damauli" />
            <p className="text-xs text-earth-400 mt-1">Type each stop as a keyword — separate with a space or comma.</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Distance (km)" name="distanceKm" type="number" min="0"
              defaultValue={e.route?.distanceKm} placeholder="200" />
            <Input label="Duration (hours)" name="durationHrs" type="number" step="0.5" min="0"
              defaultValue={e.route?.durationHrs} placeholder="7" />
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" name="supportsRoundTrip"
              defaultChecked={e.supportsRoundTrip !== false} value="true"
              className="w-4 h-4 accent-peak-600 rounded"/>
            <span className="text-sm text-earth-700">Offer round-trip tickets</span>
          </label>
        </div>
      </section>

     
      <section>
        <div className="flex items-center justify-between mb-3 pb-1 border-b border-earth-100">
          <h3 className="font-semibold text-earth-800 text-sm">Schedules &amp; Pricing</h3>
          <Button type="button" variant="secondary" size="sm" onClick={addSchedule}
            className="flex items-center gap-1">
            <PlusCircle size={14}/> Add schedule
          </Button>
        </div>

        <div className="space-y-4">
          {schedules.map((sch, i) => (
            <div key={i} className="border border-earth-200 rounded-xl p-4 bg-earth-50/40">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-semibold text-earth-700">Schedule #{i+1}</span>
                {schedules.length > 1 && (
                  <button type="button" onClick={() => removeSchedule(i)} className="text-red-400 hover:text-red-600 p-1">
                    <Trash2 size={14}/>
                  </button>
                )}
              </div>

              <Input label="Schedule label (optional)" value={sch.label}
                onChange={v => updateSchedule(i, "label", v.target.value)}
                placeholder="e.g. Morning Express, Night Deluxe" />

              <div className="grid grid-cols-3 gap-3 mt-3">
                <div>
                  <label className="label">Departure *</label>
                  <input type="time" value={sch.departureTime}
                    onChange={v => updateSchedule(i, "departureTime", v.target.value)}
                    className="input-field" required />
                </div>
                <div>
                  <label className="label">Arrival *</label>
                  <input type="time" value={sch.arrivalTime}
                    onChange={v => updateSchedule(i, "arrivalTime", v.target.value)}
                    className="input-field" required />
                </div>
                <div>
                  <label className="label">Duration (hrs)</label>
                  <input type="number" min="0" step="0.5" value={sch.estimatedHours}
                    onChange={v => updateSchedule(i, "estimatedHours", parseFloat(v.target.value)||0)}
                    className="input-field" />
                </div>
              </div>

              {/* Days */}
              <div className="mt-3">
                <label className="label">Runs on days *</label>
                <div className="flex gap-2 flex-wrap">
                  {DAYS.map(d => (
                    <button key={d} type="button" onClick={() => toggleDay(i, d)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                        sch.days.includes(d)
                          ? "bg-peak-600 text-white border-peak-600"
                          : "bg-white text-earth-500 border-earth-200 hover:border-earth-300"
                      }`}>
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              {/* Seats */}
              <div className="grid grid-cols-2 gap-3 mt-3">
                <div>
                  <label className="label">Total seats *</label>
                  <input type="number" min="1" value={sch.totalSeats}
                    onChange={v => updateSchedule(i, "totalSeats", parseInt(v.target.value)||1)}
                    className="input-field" required />
                </div>
                <div>
                  <label className="label">Available seats *</label>
                  <input type="number" min="0" max={sch.totalSeats} value={sch.availableSeats}
                    onChange={v => updateSchedule(i, "availableSeats", parseInt(v.target.value)||0)}
                    className="input-field" required />
                </div>
              </div>

              {/* Pricing */}
              <div className="grid grid-cols-2 gap-3 mt-3">
                <div>
                  <label className="label">One-way price (NPR) *</label>
                  <input type="number" min="0" value={sch.priceOneWay}
                    onChange={v => updateSchedule(i, "priceOneWay", parseFloat(v.target.value)||0)}
                    className="input-field" required />
                </div>
                <div>
                  <label className="label">Round-trip price (NPR)</label>
                  <input type="number" min="0" value={sch.priceRoundTrip}
                    onChange={v => updateSchedule(i, "priceRoundTrip", parseFloat(v.target.value)||0)}
                    className="input-field" placeholder="0 = not offered" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      
      <section>
        <h3 className="font-semibold text-earth-800 text-sm mb-3 pb-1 border-b border-earth-100">On-board Features</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {FEATURES_LIST.map(f => (
            <label key={f.key}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl border cursor-pointer transition-all text-sm ${
                features.includes(f.key)
                  ? "bg-peak-50 border-peak-400 text-peak-800 font-medium"
                  : "bg-white border-earth-200 text-earth-600 hover:border-earth-300"
              }`}>
              <input type="checkbox" className="hidden" checked={features.includes(f.key)}
                onChange={() => toggleFeature(f.key)} />
              <span className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                features.includes(f.key) ? "bg-peak-600 border-peak-600" : "border-earth-300"
              }`}>
                {features.includes(f.key) && <span className="text-white text-[10px] font-bold">✓</span>}
              </span>
              {f.label}
            </label>
          ))}
        </div>
      </section>

   
      <section>
        <h3 className="font-semibold text-earth-800 text-sm mb-3 pb-1 border-b border-earth-100">Photos (optional)</h3>
        <input type="file" name="images" accept="image/*" multiple
          className="input-field file:mr-3 file:py-1.5 file:px-4 file:rounded-lg file:border-0 file:bg-peak-50 file:text-peak-700 file:text-sm" />
        {editing?.images?.length > 0 && (
          <div className="flex gap-2 mt-2 flex-wrap">
            {editing.images.map((img,i) => <img key={i} src={img} alt="" className="h-16 w-24 rounded-lg object-cover"/>)}
          </div>
        )}
      </section>

      <div className="flex gap-3 pt-2 sticky bottom-0 bg-white py-3">
        <Button type="button" variant="secondary" onClick={onClose} className="flex-1">Cancel</Button>
        <Button type="submit" loading={loading} className="flex-1">
          {editing ? "Save changes" : "List transport"}
        </Button>
      </div>
    </form>
  );
}
