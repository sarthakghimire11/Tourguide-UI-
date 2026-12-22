import { useState } from "react";
import { PlusCircle, X, Trash2 } from "lucide-react";
import { Input, Select, Textarea, Button } from "../../../components/ui/index";

const FEATURES_LIST = [
  { key: "wifi",               label: "📶 WiFi"                },
  { key: "hot-water",          label: "🚿 Hot Water"           },
  { key: "attached-bathroom",  label: "🚽 Attached Bathroom"   },
  { key: "shower",             label: "🛁 Shower"              },
  { key: "western-toilet",     label: "🚻 Western Toilet"      },
  { key: "heating",            label: "🔥 Heating"             },
  { key: "air-conditioning",   label: "❄️ Air Conditioning"    },
  { key: "tv",                 label: "📺 TV"                  },
  { key: "breakfast-included", label: "🍳 Breakfast Included"  },
  { key: "parking",            label: "🅿️ Parking"             },
  { key: "laundry",            label: "👕 Laundry"             },
  { key: "room-service",       label: "🛎 Room Service"        },
  { key: "restaurant",         label: "🍽 Restaurant"          },
  { key: "bar",                label: "🍺 Bar"                 },
  { key: "mountain-view",      label: "🏔 Mountain View"       },
  { key: "garden",             label: "🌿 Garden"              },
  { key: "elevator",           label: "🛗 Elevator"            },
  { key: "generator",          label: "⚡ Generator"           },
  { key: "safe-box",           label: "🔒 Safe Box"            },
  { key: "tour-desk",          label: "🗺 Tour Desk"           },
];

const ROOM_CATEGORIES = ["single","double","twin","triple","suite","dormitory","family"];

const emptyRoom = () => ({
  typeName: "", category: "double",
  singleBeds: 0, doubleBeds: 1,
  totalRooms: 1, maxGuests: 2, pricePerNight: 0,
  amenities: [],
});

export default function HotelForm({ editing, cfg, onSubmit, onClose, loading }) {
  const e = editing || {};

  const [features, setFeatures] = useState(e.features || []);
  const [roomTypes, setRoomTypes] = useState(
    e.roomTypes?.length ? e.roomTypes : [emptyRoom()]
  );
  const [roomAmenityInput, setRoomAmenityInput] = useState({});

  const toggleFeature = (key) =>
    setFeatures(prev =>
      prev.includes(key) ? prev.filter(f => f !== key) : [...prev, key]
    );

  const updateRoom = (i, field, value) =>
    setRoomTypes(prev => prev.map((r, idx) => idx === i ? { ...r, [field]: value } : r));

  const addRoom = () => setRoomTypes(prev => [...prev, emptyRoom()]);
  const removeRoom = (i) => setRoomTypes(prev => prev.filter((_, idx) => idx !== i));

  const addRoomAmenity = (i) => {
    const val = (roomAmenityInput[i] || "").trim();
    if (!val) return;
    setRoomTypes(prev => prev.map((r, idx) =>
      idx === i ? { ...r, amenities: [...(r.amenities || []), val] } : r
    ));
    setRoomAmenityInput(p => ({ ...p, [i]: "" }));
  };
  const removeRoomAmenity = (ri, ai) =>
    setRoomTypes(prev => prev.map((r, idx) =>
      idx === ri ? { ...r, amenities: r.amenities.filter((_, j) => j !== ai) } : r
    ));

  const handleSubmit = (e_) => {
    e_.preventDefault();
    const fd = new FormData(e_.target);
    fd.set("features",  JSON.stringify(features));
    fd.set("roomTypes", JSON.stringify(roomTypes));
    onSubmit(fd);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-h-[80vh] overflow-y-auto pr-1">

     
      <section>
        <h3 className="font-semibold text-earth-800 text-sm mb-3 pb-1 border-b border-earth-100">Basic Information</h3>
        <div className="space-y-3">
          <Input label="Hotel / Property name *" name="name" defaultValue={e.name} required />
          <Textarea label="Description *" name="description" defaultValue={e.description} rows={3} required />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Accommodation type *" name="category" defaultValue={e.category || "hotel"}>
              {["hotel","guesthouse","teahouse","lodge","resort","homestay","hostel"].map(c => (
                <option key={c} value={c} className="capitalize">{c.charAt(0).toUpperCase()+c.slice(1)}</option>
              ))}
            </Select>
            <Select label="Star rating" name="starRating" defaultValue={e.starRating || ""}>
              <option value="">Not rated</option>
              {[1,2,3,4,5].map(n => <option key={n} value={n}>{n} Star{n>1?"s":""}</option>)}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="District *" name="district" defaultValue={e.location?.district} required />
            <Input label="Address / Area *" name="address" defaultValue={e.location?.address} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Contact phone" name="contactPhone" defaultValue={e.contactPhone} placeholder="+977 98XXXXXXXX" />
            <Input label="Contact email" name="contactEmail" defaultValue={e.contactEmail} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Check-in time" name="checkIn" defaultValue={e.policies?.checkIn || "12:00"} placeholder="12:00" />
            <Input label="Check-out time" name="checkOut" defaultValue={e.policies?.checkOut || "11:00"} placeholder="11:00" />
          </div>
          <Textarea label="Cancellation policy" name="cancellation" defaultValue={e.policies?.cancellation} rows={2}
            placeholder="e.g. Free cancellation up to 48 hours before check-in." />
        </div>
      </section>

      
      <section>
        <h3 className="font-semibold text-earth-800 text-sm mb-3 pb-1 border-b border-earth-100">
          Facilities &amp; Features
        </h3>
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
        <div className="flex items-center justify-between mb-3 pb-1 border-b border-earth-100">
          <h3 className="font-semibold text-earth-800 text-sm">Room Types</h3>
          <Button type="button" variant="secondary" size="sm" onClick={addRoom}
            className="flex items-center gap-1">
            <PlusCircle size={14}/> Add room type
          </Button>
        </div>

        <div className="space-y-4">
          {roomTypes.map((room, i) => (
            <div key={i} className="border border-earth-200 rounded-xl p-4 bg-earth-50/50">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-semibold text-earth-700">Room type #{i + 1}</span>
                {roomTypes.length > 1 && (
                  <button type="button" onClick={() => removeRoom(i)}
                    className="text-red-400 hover:text-red-600 p-1">
                    <Trash2 size={14}/>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 mb-3">
                <Input label="Room type name *" value={room.typeName} placeholder="e.g. Deluxe Double"
                  onChange={v => updateRoom(i, "typeName", v.target.value)} required />
                <Select label="Category" value={room.category}
                  onChange={v => updateRoom(i, "category", v.target.value)}>
                  {ROOM_CATEGORIES.map(c => <option key={c} value={c} className="capitalize">{c}</option>)}
                </Select>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
                <div>
                  <label className="label">Single beds</label>
                  <input type="number" min="0" value={room.singleBeds}
                    onChange={v => updateRoom(i, "singleBeds", parseInt(v.target.value)||0)}
                    className="input-field" />
                </div>
                <div>
                  <label className="label">Double beds</label>
                  <input type="number" min="0" value={room.doubleBeds}
                    onChange={v => updateRoom(i, "doubleBeds", parseInt(v.target.value)||0)}
                    className="input-field" />
                </div>
                <div>
                  <label className="label">Rooms available *</label>
                  <input type="number" min="1" value={room.totalRooms}
                    onChange={v => updateRoom(i, "totalRooms", parseInt(v.target.value)||1)}
                    className="input-field" required />
                </div>
                <div>
                  <label className="label">Max guests *</label>
                  <input type="number" min="1" value={room.maxGuests}
                    onChange={v => updateRoom(i, "maxGuests", parseInt(v.target.value)||1)}
                    className="input-field" required />
                </div>
              </div>

              <div className="mb-3">
                <label className="label">Price per night (NPR) *</label>
                <input type="number" min="0" value={room.pricePerNight}
                  onChange={v => updateRoom(i, "pricePerNight", parseFloat(v.target.value)||0)}
                  className="input-field" required />
              </div>

              {/* Room amenities */}
              <div>
                <label className="label">Room amenities (balcony, mini-bar, etc.)</label>
                <div className="flex gap-2 mb-2">
                  <input value={roomAmenityInput[i]||""} placeholder="Type and press Add"
                    onChange={v => setRoomAmenityInput(p => ({...p, [i]: v.target.value}))}
                    onKeyDown={v => { if(v.key==="Enter"){v.preventDefault(); addRoomAmenity(i); }}}
                    className="input-field flex-1 text-sm" />
                  <Button type="button" variant="secondary" size="sm" onClick={() => addRoomAmenity(i)}>Add</Button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(room.amenities||[]).map((a, ai) => (
                    <span key={ai} className="flex items-center gap-1 bg-white border border-earth-200 text-earth-600 text-xs px-2 py-1 rounded-full">
                      {a}
                      <button type="button" onClick={() => removeRoomAmenity(i, ai)}>
                        <X size={10}/>
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

 
      <section>
        <h3 className="font-semibold text-earth-800 text-sm mb-3 pb-1 border-b border-earth-100">Photos</h3>
        <div className="space-y-4">
          {[
            { name: "coverImage",        label: "🖼 Cover / Thumbnail",         multi: false, hint: "Main photo shown on listing card", accept: "image/*",  color: "peak"   },
            { name: "roomImages",        label: "🛏 Room Photos",               multi: true,  hint: "Interior shots of rooms",          accept: "image/*",  color: "blue"   },
            { name: "surroundingImages", label: "🏔 Views & Surroundings", multi: true,  hint: "Mountain views, exterior",          accept: "image/*",  color: "green"  },
            { name: "areaImages",        label: "📍 Nearby Area",              multi: true,  hint: "Local attractions, streets",        accept: "image/*",  color: "purple" },
            { name: "foodImages",        label: "🍳 Food & Breakfast",     multi: true,  hint: "Meals, breakfast spread, menu",     accept: "image/*",  color: "orange" },
          ].map(({ name, label, multi, hint, color }) => (
            <div key={name}>
              <label className="label">{label}</label>
              <p className="text-xs text-earth-400 mb-1.5">{hint}</p>
              <input type="file" name={name} accept="image/*" multiple={multi}
                className={`input-field file:mr-3 file:py-1.5 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-${color}-50 file:text-${color}-700 hover:file:bg-${color}-100`} />
              {/* Show existing images when editing */}
              {editing && editing[name] && !multi && (
                <img src={editing[name]} alt="" className="mt-2 h-20 rounded-lg object-cover"/>
              )}
              {editing && editing[name] && multi && editing[name].length > 0 && (
                <div className="flex gap-2 mt-2 flex-wrap">
                  {editing[name].map((img, ii) => (
                    <img key={ii} src={img} alt="" className="h-16 w-24 rounded-lg object-cover"/>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Submit */}
      <div className="flex gap-3 pt-2 sticky bottom-0 bg-white py-3">
        <Button type="button" variant="secondary" onClick={onClose} className="flex-1">Cancel</Button>
        <Button type="submit" loading={loading} className="flex-1">
          {editing ? "Save changes" : "Create listing"}
        </Button>
      </div>
    </form>
  );
}
