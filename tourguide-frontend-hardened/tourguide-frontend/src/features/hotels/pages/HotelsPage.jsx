import { useState, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { MapPin, SlidersHorizontal, ChevronLeft, ChevronRight,
         Phone, Mail, X, Star, Users, BedDouble, Bed,
         Wifi, Droplets, ShieldCheck, Check } from "lucide-react";
import { hotelAPI, bookingAPI } from "../../../lib/services";
import { Button, Badge, Spinner, EmptyState, Pagination,
         Modal, Input, Select, StarRating } from "../../../components/ui/index";
import MessageButton from "../../chat/components/MessageButton";
import { useAuth } from "../../../context/AuthContext";
import { apiError } from "../../../lib/errors";
import toast from "react-hot-toast";

const DISTRICTS  = ["Kathmandu","Solukhumbu","Kaski","Mustang","Manang","Dolpa","Humla","Taplejung","Sindhupalchok","Rasuwa"];
const CATEGORIES = ["hotel","guesthouse","teahouse","lodge","resort","homestay","hostel"];

const FEATURE_LABELS = {
  "wifi":"📶 WiFi","hot-water":"🚿 Hot Water","attached-bathroom":"🚽 Attached Bathroom",
  "shower":"🛁 Shower","western-toilet":"🚻 Western Toilet","heating":"🔥 Heating",
  "air-conditioning":"❄️ A/C","tv":"📺 TV","breakfast-included":"🍳 Breakfast Included",
  "parking":"🅿️ Parking","laundry":"👕 Laundry","room-service":"🛎 Room Service",
  "restaurant":"🍽 Restaurant","bar":"🍺 Bar","mountain-view":"🏔 Mountain View",
  "garden":"🌿 Garden","elevator":"🛗 Elevator","generator":"⚡ Generator",
  "safe-box":"🔒 Safe Box","tour-desk":"🗺 Tour Desk",
};

export default function Hotels() {
  const { user }   = useAuth();
  const navigate   = useNavigate();
  const [filters, setFilters] = useState({ district:"", category:"", page:1 });
  const [selected, setSelected] = useState(null);
  const [booking,  setBooking]  = useState(null);
  const [form, setForm] = useState({
    roomType:"", numberOfRooms:1, singleBeds:0, doubleBeds:1,
    checkIn:"", checkOut:"", guests:1
  });
  const [bookingLoading, setBookingLoading] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["hotels", filters],
    queryFn:  () => hotelAPI.getAll(filters).then(r => r.data),
  });
  const { data: detail, isLoading: detailLoading } = useQuery({
    queryKey: ["hotel", selected],
    queryFn:  () => hotelAPI.getById(selected).then(r => r.data.data),
    enabled:  !!selected,
  });

  const setFilter = (k,v) => setFilters(p => ({...p,[k]:v,page:1}));

  const nights = useCallback(() => {
    if (!form.checkIn || !form.checkOut) return 0;
    return Math.max(0, Math.ceil((new Date(form.checkOut) - new Date(form.checkIn)) / 86400000));
  }, [form.checkIn, form.checkOut]);

  const selectedRoom = booking?.roomTypes?.find(r => r.typeName === form.roomType);
  const totalPrice   = selectedRoom ? selectedRoom.pricePerNight * (form.numberOfRooms||1) * nights() : null;

  const handleBook = async () => {
    if (!user) { navigate("/login"); return; }
    if (!form.roomType)  { toast.error("Select a room type."); return; }
    if (!form.checkIn)   { toast.error("Select check-in date."); return; }
    if (!form.checkOut)  { toast.error("Select check-out date."); return; }
    if (nights() < 1)   { toast.error("Check-out must be after check-in."); return; }
    try {
      setBookingLoading(true);
      await bookingAPI.create({
        serviceType: "hotel",
        serviceId:   booking._id,
        details: {
          roomType:       form.roomType,
          numberOfRooms:  parseInt(form.numberOfRooms) || 1,
          checkIn:        form.checkIn,
          checkOut:       form.checkOut,
          guests:         parseInt(form.guests) || 1,
        },
      });
      toast.success("Booking confirmed! View it in My Bookings.");
      setBooking(null);
      setForm({ roomType:"", numberOfRooms:1, singleBeds:0, doubleBeds:1, checkIn:"", checkOut:"", guests:1 });
    } catch (err) {
      toast.error(apiError(err, "Booking failed."));
    } finally { setBookingLoading(false); }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-bold text-earth-900 mb-2">Hotels &amp; Stays</h1>
        <p className="text-earth-500">Teahouses, lodges, guesthouses and hotels across Nepal's trekking regions.</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-8 p-4 bg-white rounded-2xl border border-earth-100">
        <Select value={filters.district} onChange={e => setFilter("district", e.target.value)} className="flex-1 min-w-36">
          <option value="">All districts</option>
          {DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
        </Select>
        <Select value={filters.category} onChange={e => setFilter("category", e.target.value)} className="flex-1 min-w-36">
          <option value="">All types</option>
          {CATEGORIES.map(c => <option key={c} value={c} className="capitalize">{c}</option>)}
        </Select>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20"><Spinner size="lg"/></div>
      ) : !data?.data?.length ? (
        <EmptyState icon={SlidersHorizontal} title="No hotels found" description="Try different filters."/>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {data.data.map(h => (
              <HotelCard key={h._id} hotel={h}
                onView={() => setSelected(h._id)}
                onBook={() => { setBooking(h); }} />
            ))}
          </div>
          <Pagination page={filters.page} pages={data?.pagination?.pages||1}
            onChange={p => setFilters(f => ({...f, page:p}))} />
        </>
      )}

      {/* Detail modal */}
      <Modal open={!!selected} onClose={() => setSelected(null)} title="" maxWidth="max-w-4xl">
        {detailLoading ? (
          <div className="flex justify-center py-20"><Spinner size="lg"/></div>
        ) : detail ? (
          <HotelDetail hotel={detail}
            onBook={() => { setBooking(detail); setSelected(null); }} />
        ) : null}
      </Modal>

      {/* Booking modal */}
      <Modal open={!!booking} onClose={() => setBooking(null)}
        title={`Book — ${booking?.name}`} maxWidth="max-w-md">
        {booking && (
          <div className="space-y-4">
            {!booking.roomTypes?.length ? (
              <p className="text-earth-500 text-sm text-center py-4">
                This hotel has no room types set up yet.
              </p>
            ) : (
              <>
                {/* Room type */}
                <div>
                  <label className="label">Room type *</label>
                  <div className="space-y-2">
                    {booking.roomTypes.map(r => (
                      <label key={r.typeName}
                        className={`flex items-center justify-between p-3 border rounded-xl cursor-pointer transition-all ${
                          form.roomType === r.typeName
                            ? "border-peak-500 bg-peak-50"
                            : "border-earth-200 hover:border-earth-300"
                        }`}>
                        <div className="flex items-center gap-3">
                          <input type="radio" name="roomType" value={r.typeName}
                            checked={form.roomType === r.typeName}
                            onChange={() => setForm(f => ({
                              ...f, roomType: r.typeName,
                              singleBeds: r.singleBeds, doubleBeds: r.doubleBeds,
                              guests: r.maxGuests,
                            }))} className="accent-peak-600"/>
                          <div>
                            <p className="font-medium text-earth-900 text-sm">{r.typeName}</p>
                            <p className="text-xs text-earth-400">
                              {r.singleBeds > 0 && `${r.singleBeds} single `}
                              {r.doubleBeds > 0 && `${r.doubleBeds} double `}
                              bed · max {r.maxGuests} guests · {r.totalRooms} available
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0 ml-2">
                          <p className="font-bold text-earth-900 text-sm">NPR {r.pricePerNight?.toLocaleString()}</p>
                          <p className="text-xs text-earth-400">/ night</p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Dates */}
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Check-in *" type="date" value={form.checkIn}
                    min={new Date().toISOString().split("T")[0]}
                    onChange={e => setForm(f => ({...f, checkIn: e.target.value}))} />
                  <Input label="Check-out *" type="date" value={form.checkOut}
                    min={form.checkIn || new Date().toISOString().split("T")[0]}
                    onChange={e => setForm(f => ({...f, checkOut: e.target.value}))} />
                </div>

                {/* Rooms & Guests */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label">Number of rooms</label>
                    <input type="number" min="1"
                      max={booking.roomTypes?.find(r=>r.typeName===form.roomType)?.totalRooms || 10}
                      value={form.numberOfRooms}
                      onChange={e => setForm(f => ({...f, numberOfRooms: parseInt(e.target.value)||1}))}
                      className="input-field"/>
                  </div>
                  <div>
                    <label className="label">Total guests</label>
                    <input type="number" min="1" value={form.guests}
                      onChange={e => setForm(f => ({...f, guests: parseInt(e.target.value)||1}))}
                      className="input-field"/>
                  </div>
                </div>

                {/* Price summary */}
                {totalPrice !== null && nights() > 0 && (
                  <div className="bg-peak-50 border border-peak-100 rounded-xl p-4 text-sm space-y-1.5">
                    <div className="flex justify-between text-earth-600">
                      <span>NPR {selectedRoom?.pricePerNight?.toLocaleString()} × {form.numberOfRooms} room{form.numberOfRooms>1?"s":""} × {nights()} night{nights()>1?"s":""}</span>
                    </div>
                    <div className="flex justify-between font-bold text-earth-900 text-base border-t border-peak-100 pt-2">
                      <span>Total</span>
                      <span>NPR {totalPrice.toLocaleString()}</span>
                    </div>
                    <p className="text-xs text-earth-400">Payment collected at hotel or via eSewa after confirmation.</p>
                  </div>
                )}

                <Button onClick={handleBook} loading={bookingLoading} className="w-full" size="lg">
                  Confirm Booking
                </Button>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}


function HotelCard({ hotel, onView, onBook }) {
  const allImgs = [
    hotel.coverImage,
    ...(hotel.roomImages||[]),
    ...(hotel.surroundingImages||[]),
    ...(hotel.areaImages||[]),
    ...(hotel.foodImages||[]),
    ...(hotel.images||[]),
  ].filter(Boolean);
  const thumb = allImgs[0];
  const minPrice = hotel.roomTypes?.length
    ? Math.min(...hotel.roomTypes.map(r => r.pricePerNight))
    : null;

  return (
    <div className="card overflow-hidden group">
      {/* Image */}
      <div className="relative h-52 bg-earth-100 overflow-hidden cursor-pointer" onClick={onView}>
        {thumb ? (
          <img src={thumb} alt={hotel.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"/>
        ) : (
          <div className="w-full h-full flex items-center justify-center text-5xl bg-gradient-to-br from-peak-50 to-peak-100">🏔</div>
        )}
        <div className="absolute top-3 left-3 flex gap-2">
          <span className="badge bg-white/90 text-earth-700 capitalize shadow-sm">{hotel.category}</span>
          {hotel.starRating && (
            <span className="badge bg-summit-400/90 text-earth-900 shadow-sm">{"★".repeat(hotel.starRating)}</span>
          )}
        </div>
        {allImgs.length > 1 && (
          <div className="absolute bottom-3 right-3 bg-black/60 text-white text-xs px-2 py-0.5 rounded-full">
            {allImgs.length} photos
          </div>
        )}
      </div>

      <div className="p-5">
        <h3 className="font-display font-bold text-earth-900 text-lg mb-1 line-clamp-1 cursor-pointer" onClick={onView}>
          {hotel.name}
        </h3>
        <div className="flex items-center gap-1.5 text-sm text-earth-400 mb-2">
          <MapPin size={13}/> {hotel.location?.district}
          {hotel.location?.address && <span className="truncate text-xs text-earth-300">· {hotel.location.address}</span>}
        </div>
        <div className="flex items-center gap-2 mb-3">
          <StarRating value={hotel.averageRating} size={13}/>
          <span className="text-xs text-earth-400">({hotel.totalReviews} review{hotel.totalReviews!==1?"s":""})</span>
        </div>
        {/* Feature pills - show top 3 */}
        {hotel.features?.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-3">
            {hotel.features.slice(0,3).map(f => (
              <span key={f} className="text-xs bg-earth-100 text-earth-600 px-2 py-0.5 rounded-full">
                {FEATURE_LABELS[f] || f}
              </span>
            ))}
            {hotel.features.length > 3 && (
              <span className="text-xs text-earth-400 px-1">+{hotel.features.length - 3} more</span>
            )}
          </div>
        )}
        {minPrice !== null && (
          <p className="text-sm text-earth-500 mb-4">
            From <span className="font-bold text-earth-900 text-base">NPR {minPrice.toLocaleString()}</span>/night
          </p>
        )}
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" className="flex-1" onClick={onView}>View details</Button>
          <Button size="sm" className="flex-1" onClick={onBook}>Book now</Button>
        </div>
      </div>
    </div>
  );
}


function HotelDetail({ hotel, onBook }) {
  const [imgTab, setImgTab]     = useState(null);
  const [lightbox, setLightbox] = useState(null);

  // Build image tabs
  const imgTabs = [
    { key:"rooms",        label:"🛏 Rooms",        images: hotel.roomImages        || [] },
    { key:"surroundings", label:"🏔 Views",         images: hotel.surroundingImages || [] },
    { key:"area",         label:"📍 Area",          images: hotel.areaImages        || [] },
    { key:"food",         label:"🍳 Food",          images: hotel.foodImages         || [] },
    { key:"other",        label:"📷 Other",         images: hotel.images             || [] },
  ].filter(t => t.images.length > 0);

  const activeTab    = imgTab || imgTabs[0]?.key;
  const activeImages = imgTabs.find(t => t.key === activeTab)?.images || [];

  const hero = hotel.coverImage || activeImages[0];

  return (
    <div>
      {/* Hero + image slider */}
      <div className="-mx-6 -mt-6 mb-0 relative">
        <ImageSlider
          images={[hotel.coverImage, ...activeImages].filter(Boolean)}
          onClickImage={(i) => setLightbox({ images: [hotel.coverImage,...activeImages].filter(Boolean), index: i })}
        />
      </div>

      {/* Image category tabs */}
      {imgTabs.length > 1 && (
        <div className="flex gap-2 px-6 py-3 bg-earth-50 border-b border-earth-100 overflow-x-auto">
          {imgTabs.map(t => (
            <button key={t.key} onClick={() => setImgTab(t.key)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                activeTab === t.key ? "bg-peak-600 text-white" : "bg-white text-earth-600 border border-earth-200 hover:border-earth-300"
              }`}>
              {t.label} ({t.images.length})
            </button>
          ))}
        </div>
      )}

      <div className="p-6 space-y-6">
        {/* Header */}
        <div>
          <div className="flex items-start justify-between gap-4 mb-2">
            <div>
              <h2 className="font-display text-2xl font-bold text-earth-900">{hotel.name}</h2>
              <div className="flex items-center gap-2 text-sm text-earth-400 mt-1">
                <MapPin size={13}/> {hotel.location?.district} · {hotel.location?.address}
              </div>
            </div>
            <div className="text-right shrink-0">
              {hotel.starRating && (
                <div className="text-summit-500 text-lg">{"★".repeat(hotel.starRating)}</div>
              )}
              <div className="flex items-center gap-1 justify-end">
                <StarRating value={hotel.averageRating} size={14}/>
                <span className="text-xs text-earth-400">({hotel.totalReviews})</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Badge label={hotel.category}/>
            {hotel.contactPhone && (
              <span className="flex items-center gap-1 text-xs text-earth-500 bg-earth-50 px-2 py-1 rounded-full">
                <Phone size={11}/> {hotel.contactPhone}
              </span>
            )}
            {hotel.contactEmail && (
              <span className="flex items-center gap-1 text-xs text-earth-500 bg-earth-50 px-2 py-1 rounded-full">
                <Mail size={11}/> {hotel.contactEmail}
              </span>
            )}
          </div>
        </div>

        {/* Description */}
        <p className="text-earth-600 text-sm leading-relaxed">{hotel.description}</p>

        {/* Policies */}
        <div className="flex flex-wrap gap-4 text-sm text-earth-600 bg-earth-50 rounded-xl p-4">
          <span>🕐 Check-in: <strong>{hotel.policies?.checkIn || "12:00"}</strong></span>
          <span>🕐 Check-out: <strong>{hotel.policies?.checkOut || "11:00"}</strong></span>
          {hotel.policies?.cancellation && (
            <span className="w-full text-xs text-earth-400">📋 {hotel.policies.cancellation}</span>
          )}
        </div>

        {/* Features */}
        {hotel.features?.length > 0 && (
          <div>
            <h3 className="font-display text-lg font-bold text-earth-900 mb-3">Facilities &amp; Features</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {hotel.features.map(f => (
                <div key={f} className="flex items-center gap-2 text-sm text-earth-700 bg-green-50 border border-green-100 rounded-xl px-3 py-2">
                  <Check size={14} className="text-green-600 shrink-0"/>
                  {FEATURE_LABELS[f] || f}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Room Types */}
        <div>
          <h3 className="font-display text-lg font-bold text-earth-900 mb-3">Room Types</h3>
          {!hotel.roomTypes?.length ? (
            <p className="text-earth-400 text-sm">No room types listed yet.</p>
          ) : (
            <div className="space-y-3">
              {hotel.roomTypes.map((room, i) => (
                <div key={i} className="border border-earth-100 rounded-2xl p-4 hover:border-peak-200 transition-colors">
                  <div className="flex items-start justify-between gap-4 mb-2">
                    <div>
                      <p className="font-semibold text-earth-900">{room.typeName}</p>
                      <div className="flex items-center gap-3 text-xs text-earth-400 mt-1">
                        {room.singleBeds > 0 && (
                          <span className="flex items-center gap-1"><Bed size={11}/> {room.singleBeds} single</span>
                        )}
                        {room.doubleBeds > 0 && (
                          <span className="flex items-center gap-1"><BedDouble size={11}/> {room.doubleBeds} double</span>
                        )}
                        <span className="flex items-center gap-1"><Users size={11}/> max {room.maxGuests}</span>
                        <span>{room.totalRooms} room{room.totalRooms!==1?"s":""} available</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-earth-900 text-lg">NPR {room.pricePerNight?.toLocaleString()}</p>
                      <p className="text-xs text-earth-400">per night</p>
                    </div>
                  </div>
                  {room.amenities?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {room.amenities.map(a => (
                        <span key={a} className="px-2 py-0.5 bg-peak-50 text-peak-700 rounded-full text-xs">{a}</span>
                      ))}
                    </div>
                  )}
                  {room.images?.length > 0 && (
                    <div className="flex gap-2 mt-3 overflow-x-auto">
                      {room.images.map((img, ri) => (
                        <img key={ri} src={img} alt="" onClick={() => setLightbox({ images: room.images, index: ri })}
                          className="h-20 w-28 rounded-xl object-cover shrink-0 cursor-pointer hover:opacity-90"/>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Condition updates */}
        {hotel.conditionUpdates?.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
            <p className="font-semibold text-amber-800 text-sm mb-2">📡 Live updates from hotel</p>
            {hotel.conditionUpdates.slice(-3).reverse().map((u, i) => (
              <div key={i} className="text-xs text-amber-700 mb-1.5">
                {u.weather      && <span className="mr-2">🌤 {u.weather}</span>}
                {u.roadCondition && <span className="mr-2">🚧 {u.roadCondition}</span>}
                {u.note          && <span>{u.note}</span>}
                <span className="text-amber-400 ml-1">({new Date(u.updatedAt).toLocaleDateString()})</span>
              </div>
            ))}
          </div>
        )}

        {/* Reviews */}
        {hotel.reviews?.length > 0 && (
          <div>
            <h3 className="font-display text-lg font-bold text-earth-900 mb-3">
              Guest Reviews ({hotel.totalReviews})
            </h3>
            <div className="space-y-3">
              {hotel.reviews.map((r, i) => (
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
                    <p className="text-earth-600 text-sm leading-relaxed">"{r.review.comment}"</p>
                  )}
                  <p className="text-xs text-earth-400 mt-1">
                    {new Date(r.review?.reviewedAt || r.createdAt).toLocaleDateString("en-NP", { dateStyle: "medium" })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-3">
          <Button onClick={onBook} className="w-full" size="lg">Book this hotel</Button>
          {hotel.owner?._id && (
            <MessageButton recipientId={hotel.owner._id}
              recipientName={hotel.owner.firstName || "Hotel"}
              serviceType="hotel" serviceId={hotel._id}
              size="lg" className="w-full justify-center" />
          )}
        </div>
      </div>

      {/* Lightbox */}
      {lightbox && (
        <Lightbox images={lightbox.images} index={lightbox.index}
          onClose={() => setLightbox(null)}
          onChange={i => setLightbox(l => ({...l, index: i}))} />
      )}
    </div>
  );
}

/* ── Image Slider ────────────────────────────────────────────────────────── */
function ImageSlider({ images, onClickImage }) {
  const [idx, setIdx] = useState(0);
  const imgs = images.filter(Boolean);
  if (!imgs.length) return (
    <div className="h-64 bg-gradient-to-br from-peak-50 to-peak-100 flex items-center justify-center text-6xl rounded-t-2xl">🏔</div>
  );

  const prev = (e) => { e.stopPropagation(); setIdx(i => (i-1+imgs.length) % imgs.length); };
  const next = (e) => { e.stopPropagation(); setIdx(i => (i+1) % imgs.length); };

  return (
    <div className="relative h-72 bg-black rounded-t-2xl overflow-hidden group">
      {imgs.map((img, i) => (
        <img key={i} src={img} alt=""
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 cursor-pointer ${i === idx ? "opacity-100" : "opacity-0"}`}
          onClick={() => onClickImage?.(i)} />
      ))}

      {imgs.length > 1 && (
        <>
          <button onClick={prev}
            className="absolute left-3 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white rounded-full p-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <ChevronLeft size={20}/>
          </button>
          <button onClick={next}
            className="absolute right-3 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white rounded-full p-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <ChevronRight size={20}/>
          </button>
          {/* Dots */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
            {imgs.map((_, i) => (
              <button key={i} onClick={e => { e.stopPropagation(); setIdx(i); }}
                className={`w-2 h-2 rounded-full transition-all ${i === idx ? "bg-white" : "bg-white/40"}`}/>
            ))}
          </div>
          <div className="absolute top-3 right-3 bg-black/50 text-white text-xs px-2.5 py-1 rounded-full">
            {idx+1} / {imgs.length}
          </div>
        </>
      )}
    </div>
  );
}


function Lightbox({ images, index, onClose, onChange }) {
  const imgs = images.filter(Boolean);
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/95 p-4" onClick={onClose}>
      <button onClick={e => { e.stopPropagation(); onClose(); }}
        className="absolute top-4 right-4 text-white/70 hover:text-white p-2 bg-black/40 rounded-full">
        <X size={22}/>
      </button>
      {imgs.length > 1 && (
        <>
          <button onClick={e => { e.stopPropagation(); onChange((index-1+imgs.length)%imgs.length); }}
            className="absolute left-4 text-white/70 hover:text-white p-3 bg-black/40 rounded-full">
            <ChevronLeft size={24}/>
          </button>
          <button onClick={e => { e.stopPropagation(); onChange((index+1)%imgs.length); }}
            className="absolute right-4 text-white/70 hover:text-white p-3 bg-black/40 rounded-full">
            <ChevronRight size={24}/>
          </button>
        </>
      )}
      <img src={imgs[index]} alt="" onClick={e => e.stopPropagation()}
        className="max-h-[88vh] max-w-[90vw] object-contain rounded-xl"/>
      <div className="absolute bottom-4 text-white/50 text-sm">{index+1} / {imgs.length}</div>
    </div>
  );
}
