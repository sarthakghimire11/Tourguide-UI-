import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Bus, MapPin, Clock, Users, ArrowRight, ArrowLeftRight,
         ChevronLeft, ChevronRight, X, Check } from "lucide-react";
import { transportAPI, bookingAPI } from "../../../lib/services";
import { Button, Badge, ViaStops, Spinner, EmptyState, Pagination,
         Modal, Input, Select, StarRating } from "../../../components/ui/index";
import MessageButton from "../../chat/components/MessageButton";
import { useAuth } from "../../../context/AuthContext";
import { apiError } from "../../../lib/errors";
import toast from "react-hot-toast";

const TYPES = ["bus","jeep","van","car","helicopter","microbus"];
const FEATURE_LABELS = {
  "ac":"❄️ AC", "wifi":"📶 WiFi", "usb-charging":"🔌 USB Charging",
  "reclining-seats":"💺 Reclining Seats", "restroom":"🚻 Restroom",
  "tv-screen":"📺 TV", "drinking-water":"💧 Water", "blanket":"🛏 Blanket",
  "luggage-space":"🧳 Luggage", "wheelchair-accessible":"♿ Accessible",
};
const DAY_NAMES = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

export default function Transport() {
  const { user }   = useAuth();
  const navigate   = useNavigate();
  const [filters, setFilters] = useState({ from:"", to:"", type:"", date:"", page:1 });
  const [selected, setSelected] = useState(null);
  const [booking,  setBooking]  = useState(null);   // { transport, schedule }
  const [form, setForm] = useState({
    tripType: "one-way",    // "one-way" | "round-trip"
    travelDate: "",
    returnDate: "",
    numberOfSeats: 1,
    passengerName: "",
    passengerPhone: "",
  });
  const [bookingLoading, setBookingLoading] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["transport", filters],
    queryFn:  () => transportAPI.getAll(filters).then(r => r.data),
  });

  const { data: detail, isLoading: detailLoading } = useQuery({
    queryKey: ["transport-detail", selected],
    queryFn:  () => transportAPI.getById(selected).then(r => r.data.data),
    enabled:  !!selected,
  });

  const setFilter = (k,v) => setFilters(p => ({...p,[k]:v,page:1}));

  const pricePerSeat = booking
    ? (form.tripType === "round-trip" && booking.schedule.priceRoundTrip > 0
        ? booking.schedule.priceRoundTrip
        : booking.schedule.priceOneWay)
    : 0;
  const totalPrice = pricePerSeat * form.numberOfSeats;

  const handleBook = async () => {
    if (!user) { navigate("/login"); return; }
    if (!form.travelDate)    { toast.error("Select a travel date."); return; }
    if (form.tripType === "round-trip" && !form.returnDate) { toast.error("Select return date."); return; }
    if (form.numberOfSeats < 1) { toast.error("At least 1 seat required."); return; }
    try {
      setBookingLoading(true);
      await bookingAPI.create({
        serviceType: "transport",
        serviceId:   booking.transport._id,
        details: {
          scheduleId:     booking.schedule._id,
          travelDate:     form.travelDate,
          returnDate:     form.tripType === "round-trip" ? form.returnDate : undefined,
          tripType:       form.tripType,
          numberOfSeats:  parseInt(form.numberOfSeats),
          passengerName:  form.passengerName,
          passengerPhone: form.passengerPhone,
        },
      });
      toast.success("Seats booked! View in My Bookings.");
      setBooking(null);
      setForm({ tripType:"one-way", travelDate:"", returnDate:"", numberOfSeats:1, passengerName:"", passengerPhone:"" });
    } catch (err) {
      toast.error(apiError(err, "Booking failed."));
    } finally { setBookingLoading(false); }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-bold text-earth-900 mb-2">Transport</h1>
        <p className="text-earth-500">Book seats on buses, jeeps, vans, helicopters and more across Nepal.</p>
      </div>

      {/* Search bar */}
      <div className="bg-white rounded-2xl border border-earth-100 shadow-sm p-5 mb-8">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
          <Input placeholder="From (e.g. Kathmandu)" value={filters.from}
            onChange={e => setFilter("from", e.target.value)} />
          <Input placeholder="To (e.g. Pokhara)" value={filters.to}
            onChange={e => setFilter("to", e.target.value)} />
          <Input type="date" value={filters.date} min={new Date().toISOString().split("T")[0]}
            onChange={e => setFilter("date", e.target.value)} />
          <Select value={filters.type} onChange={e => setFilter("type", e.target.value)}>
            <option value="">All vehicles</option>
            {TYPES.map(t => <option key={t} value={t} className="capitalize">{t.charAt(0).toUpperCase()+t.slice(1)}</option>)}
          </Select>
        </div>
        <Button onClick={() => setFilters(f => ({...f}))} className="flex items-center gap-2">
          <MapPin size={16}/> Search routes
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20"><Spinner size="lg"/></div>
      ) : !data?.data?.length ? (
        <EmptyState icon={Bus} title="No transport found" description="Try different route or date filters."/>
      ) : (
        <>
          <div className="space-y-4">
            {data.data.map(t => (
              <TransportCard key={t._id} transport={t}
                onView={() => setSelected(t._id)}
                onBook={(schedule) => { setBooking({ transport: t, schedule }); }} />
            ))}
          </div>
          <Pagination page={filters.page} pages={data?.pagination?.pages||1}
            onChange={p => setFilters(f => ({...f,page:p}))} />
        </>
      )}

      {/* Detail modal */}
      <Modal open={!!selected} onClose={() => setSelected(null)} title="" maxWidth="max-w-3xl">
        {detailLoading ? (
          <div className="flex justify-center py-16"><Spinner size="lg"/></div>
        ) : detail ? (
          <TransportDetail transport={detail}
            onBook={(schedule) => { setBooking({ transport: detail, schedule }); setSelected(null); }} />
        ) : null}
      </Modal>

      {/* Booking modal */}
      <Modal open={!!booking} onClose={() => setBooking(null)}
        title="Book your seats" maxWidth="max-w-md">
        {booking && (
          <div className="space-y-4">
            {/* Route summary */}
            <div className="bg-peak-50 rounded-xl p-4">
              <p className="font-bold text-earth-900">{booking.transport.vehicleName}</p>
              <div className="flex items-center gap-2 text-sm text-earth-600 mt-1">
                <span>{booking.transport.route.from}</span>
                <ArrowRight size={14}/>
                <span>{booking.transport.route.to}</span>
              </div>
              <p className="text-sm text-earth-500 mt-1">
                {booking.schedule.label || `${booking.schedule.departureTime} → ${booking.schedule.arrivalTime}`}
                {booking.schedule.estimatedHours ? ` · ~${booking.schedule.estimatedHours}h` : ""}
              </p>
              <p className="text-xs text-earth-400 mt-1">
                {booking.schedule.availableSeats} seats available
              </p>
            </div>

            {/* One-way / Round-trip */}
            {booking.transport.supportsRoundTrip && booking.schedule.priceRoundTrip > 0 && (
              <div>
                <label className="label">Trip type</label>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { value:"one-way",    label:"One Way",    price: booking.schedule.priceOneWay,    icon: ArrowRight },
                    { value:"round-trip", label:"Round Trip", price: booking.schedule.priceRoundTrip, icon: ArrowLeftRight },
                  ].map(({ value, label, price, icon: Icon }) => (
                    <label key={value}
                      className={`flex flex-col items-center p-3 border rounded-xl cursor-pointer transition-all ${
                        form.tripType === value
                          ? "border-peak-500 bg-peak-50"
                          : "border-earth-200 hover:border-earth-300"
                      }`}>
                      <input type="radio" name="tripType" value={value} className="hidden"
                        checked={form.tripType === value}
                        onChange={() => setForm(f => ({...f, tripType: value}))} />
                      <Icon size={18} className={form.tripType===value ? "text-peak-600" : "text-earth-400"} />
                      <span className="text-sm font-medium mt-1">{label}</span>
                      <span className="text-xs text-earth-500">NPR {price?.toLocaleString()}/seat</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Dates */}
            <div className={form.tripType === "round-trip" ? "grid grid-cols-2 gap-3" : ""}>
              <Input label="Travel date *" type="date" value={form.travelDate}
                min={new Date().toISOString().split("T")[0]}
                onChange={e => setForm(f => ({...f, travelDate: e.target.value}))} />
              {form.tripType === "round-trip" && (
                <Input label="Return date *" type="date" value={form.returnDate}
                  min={form.travelDate || new Date().toISOString().split("T")[0]}
                  onChange={e => setForm(f => ({...f, returnDate: e.target.value}))} />
              )}
            </div>

            {/* Seats */}
            <div>
              <label className="label">Number of seats *</label>
              <input type="number" min="1" max={booking.schedule.availableSeats}
                value={form.numberOfSeats}
                onChange={e => setForm(f => ({...f, numberOfSeats: parseInt(e.target.value)||1}))}
                className="input-field" />
              <p className="text-xs text-earth-400 mt-1">Max: {booking.schedule.availableSeats} seats available</p>
            </div>

            {/* Passenger info */}
            <Input label="Lead passenger name" placeholder="Full name"
              value={form.passengerName}
              onChange={e => setForm(f => ({...f, passengerName: e.target.value}))} />
            <Input label="Contact phone" placeholder="+977 98XXXXXXXX"
              value={form.passengerPhone}
              onChange={e => setForm(f => ({...f, passengerPhone: e.target.value}))} />

            {/* Price summary */}
            {form.numberOfSeats > 0 && (
              <div className="bg-peak-50 border border-peak-100 rounded-xl p-4 text-sm space-y-1.5">
                <div className="flex justify-between text-earth-600">
                  <span>NPR {pricePerSeat?.toLocaleString()} × {form.numberOfSeats} seat{form.numberOfSeats>1?"s":""}</span>
                </div>
                {form.tripType === "round-trip" && (
                  <p className="text-xs text-green-600">✓ Round-trip price included</p>
                )}
                <div className="flex justify-between font-bold text-earth-900 text-base border-t border-peak-100 pt-2">
                  <span>Total</span>
                  <span>NPR {totalPrice?.toLocaleString()}</span>
                </div>
              </div>
            )}

            <Button onClick={handleBook} loading={bookingLoading} className="w-full" size="lg">
              Confirm Booking
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}


function TransportCard({ transport, onView, onBook }) {
  const todayDay = DAY_NAMES[new Date().getDay()];
  const todaySchedules = transport.schedules?.filter(s => s.days.includes(todayDay)) || [];
  const minPrice = transport.schedules?.length
    ? Math.min(...transport.schedules.map(s => s.priceOneWay))
    : null;

  return (
    <div className="card p-5 hover:shadow-card-hover transition-shadow">
      <div className="flex items-start justify-between gap-4">
        {/* Left */}
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-2xl">{transport.type==="bus"?"🚌":transport.type==="helicopter"?"🚁":transport.type==="jeep"?"🚙":"🚐"}</span>
            <div>
              <h3 className="font-display font-bold text-earth-900">{transport.vehicleName}</h3>
              <div className="flex items-center gap-1.5 text-xs text-earth-400">
                <Badge label={transport.type}/>
                {transport.totalCapacity && <span>· {transport.totalCapacity} seats total</span>}
              </div>
            </div>
          </div>

          {/* Route */}
          <div className="flex items-center gap-3 mb-3">
            <div className="text-center">
              <p className="font-bold text-earth-900">{transport.route.from}</p>
            </div>
            <div className="flex-1 flex flex-col items-center">
              <div className="flex items-center gap-1 text-earth-300 w-full">
                <div className="flex-1 h-px bg-earth-200"/>
                <ArrowRight size={16} className="text-peak-400 shrink-0"/>
                <div className="flex-1 h-px bg-earth-200"/>
              </div>
              {transport.route.distanceKm && (
                <p className="text-xs text-earth-400 mt-0.5">{transport.route.distanceKm} km</p>
              )}
            </div>
            <div className="text-center">
              <p className="font-bold text-earth-900">{transport.route.to}</p>
            </div>
          </div>

          {/* Via stops */}
          {transport.route.viaStops?.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap mb-2">
              <span className="text-xs text-earth-400">via</span>
              <ViaStops stops={transport.route.viaStops} />
            </div>
          )}

          {/* Features */}
          {transport.features?.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-3">
              {transport.features.slice(0,4).map(f => (
                <span key={f} className="text-xs bg-earth-100 text-earth-600 px-2 py-0.5 rounded-full">
                  {FEATURE_LABELS[f]||f}
                </span>
              ))}
            </div>
          )}

          {/* Today's schedules */}
          {todaySchedules.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {todaySchedules.map((s,i) => (
                <button key={i} onClick={() => onBook(s)}
                  className="flex items-center gap-1.5 bg-green-50 border border-green-200 text-green-800 text-xs px-3 py-1.5 rounded-full hover:bg-green-100 transition-colors font-medium">
                  <Clock size={11}/>
                  {s.departureTime} → {s.arrivalTime}
                  <span className="text-green-600">· NPR {s.priceOneWay?.toLocaleString()}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right */}
        <div className="text-right shrink-0">
          {minPrice !== null && (
            <div className="mb-2">
              <p className="text-xs text-earth-400">From</p>
              <p className="font-bold text-earth-900 text-lg">NPR {minPrice?.toLocaleString()}</p>
              <p className="text-xs text-earth-400">per seat</p>
            </div>
          )}
          {transport.supportsRoundTrip && (
            <p className="text-xs text-peak-600 mb-2 flex items-center gap-1 justify-end">
              <ArrowLeftRight size={11}/> Round-trip available
            </p>
          )}
          <div className="flex flex-col gap-2">
            <Button variant="secondary" size="sm" onClick={onView}>View details</Button>
            {transport.schedules?.length > 0 ? (
              <Button size="sm" onClick={() => onBook(transport.schedules[0])}>Book now</Button>
            ) : (
              <Button size="sm" disabled>No schedules</Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Transport Detail ────────────────────────────────────────────────────── */
function TransportDetail({ transport, onBook }) {
  const [imgIdx, setImgIdx] = useState(0);
  const imgs = transport.images || [];

  return (
    <div>
      {/* Image slider */}
      {imgs.length > 0 && (
        <div className="-mx-6 -mt-6 mb-6 relative h-56 bg-black rounded-t-2xl overflow-hidden group">
          <img src={imgs[imgIdx]} alt="" className="w-full h-full object-cover"/>
          {imgs.length > 1 && (
            <>
              <button onClick={() => setImgIdx(i => (i-1+imgs.length)%imgs.length)}
                className="absolute left-3 top-1/2 -translate-y-1/2 bg-black/50 text-white rounded-full p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <ChevronLeft size={18}/>
              </button>
              <button onClick={() => setImgIdx(i => (i+1)%imgs.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 bg-black/50 text-white rounded-full p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <ChevronRight size={18}/>
              </button>
              <div className="absolute bottom-3 right-3 bg-black/50 text-white text-xs px-2 py-0.5 rounded-full">
                {imgIdx+1}/{imgs.length}
              </div>
            </>
          )}
        </div>
      )}

      <div className="p-6 space-y-5">
        {/* Header */}
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge label={transport.type}/>
            {transport.supportsRoundTrip && (
              <span className="badge bg-peak-50 text-peak-700 flex items-center gap-1">
                <ArrowLeftRight size={10}/> Round-trip
              </span>
            )}
            <div className="flex items-center gap-1.5 ml-1">
              <StarRating value={transport.averageRating} size={13}/>
              <span className="text-xs text-earth-400">({transport.totalReviews})</span>
            </div>
          </div>
          <h2 className="font-display text-2xl font-bold text-earth-900">{transport.vehicleName}</h2>
          <p className="text-xs text-earth-400 mt-0.5">Reg: {transport.registrationNumber} · {transport.totalCapacity} seats</p>
        </div>

        {/* Route */}
        <div className="bg-earth-50 rounded-2xl p-4">
          <div className="flex items-center gap-4 mb-2">
            <div>
              <p className="text-xs text-earth-400">FROM</p>
              <p className="font-bold text-earth-900 text-lg">{transport.route.from}</p>
            </div>
            <div className="flex-1 flex flex-col items-center">
              <ArrowRight size={20} className="text-peak-500"/>
              {transport.route.distanceKm && <p className="text-xs text-earth-400">{transport.route.distanceKm} km</p>}
              {transport.route.durationHrs && <p className="text-xs text-earth-400">~{transport.route.durationHrs}h</p>}
            </div>
            <div className="text-right">
              <p className="text-xs text-earth-400">TO</p>
              <p className="font-bold text-earth-900 text-lg">{transport.route.to}</p>
            </div>
          </div>
          {transport.route.viaStops?.length > 0 && (
            <div className="mt-2 flex items-center gap-1.5 flex-wrap">
              <span className="text-xs text-earth-500">📍 Via:</span>
              <ViaStops stops={transport.route.viaStops} size="md" />
            </div>
          )}
        </div>

        {/* Features */}
        {transport.features?.length > 0 && (
          <div>
            <h3 className="font-semibold text-earth-800 text-sm mb-2">On-board features</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {transport.features.map(f => (
                <div key={f} className="flex items-center gap-2 text-sm text-earth-700 bg-green-50 border border-green-100 rounded-xl px-3 py-2">
                  <Check size={13} className="text-green-600 shrink-0"/>
                  {FEATURE_LABELS[f]||f}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Schedules */}
        <div>
          <h3 className="font-display text-lg font-bold text-earth-900 mb-3">Available Schedules</h3>
          {!transport.schedules?.length ? (
            <p className="text-earth-400 text-sm">No schedules listed yet.</p>
          ) : (
            <div className="space-y-3">
              {transport.schedules.map((s,i) => (
                <div key={i} className="border border-earth-100 rounded-2xl p-4 hover:border-peak-200 transition-colors">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      {s.label && <p className="font-semibold text-earth-900 mb-1">{s.label}</p>}
                      <div className="flex items-center gap-3 text-earth-700">
                        <span className="font-bold text-lg">{s.departureTime}</span>
                        <ArrowRight size={16} className="text-earth-300"/>
                        <span className="font-bold text-lg">{s.arrivalTime}</span>
                        {s.estimatedHours && (
                          <span className="text-xs text-earth-400 flex items-center gap-1">
                            <Clock size={11}/> ~{s.estimatedHours}h
                          </span>
                        )}
                      </div>
                      {/* Days */}
                      <div className="flex gap-1 mt-2 flex-wrap">
                        {DAY_NAMES.map(d => (
                          <span key={d}
                            className={`text-xs px-2 py-0.5 rounded-full ${
                              s.days?.includes(d)
                                ? "bg-peak-100 text-peak-700 font-semibold"
                                : "bg-earth-100 text-earth-300"
                            }`}>
                            {d}
                          </span>
                        ))}
                      </div>
                      <p className="text-xs text-earth-400 mt-2 flex items-center gap-1">
                        <Users size={11}/> {s.availableSeats} of {s.totalSeats} seats available
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="mb-1">
                        <p className="text-xs text-earth-400">One-way</p>
                        <p className="font-bold text-earth-900">NPR {s.priceOneWay?.toLocaleString()}</p>
                      </div>
                      {s.priceRoundTrip > 0 && (
                        <div className="mb-2">
                          <p className="text-xs text-earth-400">Round-trip</p>
                          <p className="font-bold text-peak-700">NPR {s.priceRoundTrip?.toLocaleString()}</p>
                        </div>
                      )}
                      <Button size="sm" disabled={s.availableSeats===0}
                        onClick={() => onBook(s)}>
                        {s.availableSeats===0 ? "Full" : "Select"}
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Condition updates */}
        {transport.conditionUpdates?.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
            <p className="font-semibold text-amber-800 text-sm mb-2">📡 Live updates from operator</p>
            {transport.conditionUpdates.slice(-2).reverse().map((u,i) => (
              <div key={i} className="text-xs text-amber-700 mb-1.5">
                {u.roadCondition && <span className="mr-2">🚧 {u.roadCondition}</span>}
                {u.weather       && <span className="mr-2">🌤 {u.weather}</span>}
                {u.estimatedDelay && <span className="mr-2">⏳ Delay: {u.estimatedDelay}</span>}
                {u.note          && <span>{u.note}</span>}
                <span className="text-amber-400 ml-1">({new Date(u.updatedAt).toLocaleDateString()})</span>
              </div>
            ))}
          </div>
        )}

        {/* Reviews */}
        {transport.reviews?.length > 0 && (
          <div>
            <h3 className="font-display text-lg font-bold text-earth-900 mb-3">
              Passenger Reviews ({transport.totalReviews})
            </h3>
            <div className="space-y-3">
              {transport.reviews.map((r,i) => (
                <div key={i} className="border border-earth-100 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 bg-peak-100 rounded-full flex items-center justify-center text-peak-700 text-sm font-semibold">
                        {r.user?.firstName?.[0]}
                      </div>
                      <span className="font-medium text-earth-900 text-sm">{r.user?.firstName} {r.user?.lastName}</span>
                    </div>
                    <StarRating value={r.review?.rating} size={14}/>
                  </div>
                  {r.review?.comment && (
                    <p className="text-earth-600 text-sm">"{r.review.comment}"</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
