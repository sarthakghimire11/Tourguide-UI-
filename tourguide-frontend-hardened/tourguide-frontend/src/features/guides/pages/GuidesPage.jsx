import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Users, Globe, Award, Check, MapPin, ChevronDown, ChevronUp,
         ShieldCheck, ShieldAlert, Image as ImageIcon } from "lucide-react";
import { guideAPI, bookingAPI } from "../../../lib/services";
import { Button, Spinner, EmptyState, Pagination,
         Modal, Input, Select, Textarea, StarRating } from "../../../components/ui/index";
import MessageButton from "../../chat/components/MessageButton";
import { useAuth } from "../../../context/AuthContext";
import { apiError } from "../../../lib/errors";
import toast from "react-hot-toast";

// Keep in sync with backend models/Guide.js GUIDE_ROLES
const ROLE_LABELS = {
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
const ROLES = Object.keys(ROLE_LABELS);

const priceLabel = (g) => g.pricingType === "package"
  ? `NPR ${g.packagePrice?.toLocaleString() || 0} (package)`
  : `NPR ${g.ratesPerDay?.toLocaleString() || 0}/day`;

export default function Guides() {
  const { user }   = useAuth();
  const navigate   = useNavigate();
  const [filters, setFilters] = useState({ role:"", availability:"", page:1 });
  const [selected, setSelected] = useState(null);
  const [booking,  setBooking]  = useState(null);
  const [form, setForm] = useState({ startDate:"", numberOfDays:1, groupSize:1, itineraryNote:"" });
  const [bookingLoading, setBookingLoading] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["guides", filters],
    queryFn:  () => guideAPI.getAll(filters).then(r => r.data),
  });
  const { data: detail, isLoading: detailLoading } = useQuery({
    queryKey: ["guide", selected],
    queryFn:  () => guideAPI.getById(selected).then(r => r.data.data),
    enabled:  !!selected,
  });

  const isPackage = booking?.pricingType === "package";
  const estimatedTotal = booking
    ? (isPackage ? (booking.packagePrice || 0) : (booking.ratesPerDay || 0) * parseInt(form.numberOfDays || 0))
    : 0;

  const handleBook = async () => {
    if (!user) { navigate("/login"); return; }
    if (!form.startDate) { toast.error("Select a start date."); return; }
    if (!isPackage && !form.numberOfDays) { toast.error("Enter number of days."); return; }
    try {
      setBookingLoading(true);
      await bookingAPI.create({
        serviceType: "guide", serviceId: booking._id,
        details: {
          startDate:     form.startDate,
          numberOfDays:  isPackage ? 1 : parseInt(form.numberOfDays),
          groupSize:     parseInt(form.groupSize) || 1,
          itineraryNote: form.itineraryNote,
        },
      });
      toast.success("Guide hired! Check My Bookings for status.");
      setBooking(null);
      setForm({ startDate:"", numberOfDays:1, groupSize:1, itineraryNote:"" });
    } catch (err) {
      toast.error(apiError(err, "Booking failed."));
    } finally { setBookingLoading(false); }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-bold text-earth-900 mb-2">Guides</h1>
        <p className="text-earth-500">Hire local guides for treks, city tours, cultural trips, cycling, and more.</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-8 p-4 bg-white rounded-2xl border border-earth-100">
        <Select value={filters.role}
          onChange={e => setFilters(f => ({ ...f, role: e.target.value, page: 1 }))}
          className="flex-1 min-w-44">
          <option value="">All roles</option>
          {ROLES.map(r => (
            <option key={r} value={r}>{ROLE_LABELS[r]}</option>
          ))}
        </Select>
        <Select value={filters.availability}
          onChange={e => setFilters(f => ({ ...f, availability: e.target.value, page: 1 }))}
          className="flex-1 min-w-40">
          <option value="">Any availability</option>
          <option value="available">✅ Available now</option>
          <option value="partially-available">🟡 Partially available</option>
        </Select>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20"><Spinner size="lg"/></div>
      ) : !data?.data?.length ? (
        <EmptyState icon={Users} title="No guides found" description="Try different filters."/>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {data.data.map(g => (
              <GuideCard key={g._id} guide={g}
                onView={() => setSelected(g._id)}
                onBook={() => setBooking(g)} />
            ))}
          </div>
          <Pagination page={filters.page} pages={data?.pagination?.pages || 1}
            onChange={p => setFilters(f => ({ ...f, page: p }))} />
        </>
      )}

      {/* Detail Modal ("View details") */}
      <Modal open={!!selected} onClose={() => setSelected(null)} title="" maxWidth="max-w-3xl">
        {detailLoading
          ? <div className="flex justify-center py-16"><Spinner size="lg"/></div>
          : detail
          ? <GuideDetail guide={detail}
              onBook={() => { setBooking(detail); setSelected(null); }} />
          : null}
      </Modal>

      {/* Hire Modal */}
      <Modal open={!!booking} onClose={() => setBooking(null)}
        title={`Hire — ${booking?.fullName}`} maxWidth="max-w-md">
        {booking && (
          <div className="space-y-4">
            <div className="bg-peak-50 rounded-xl p-4">
              <p className="font-bold text-earth-900">{booking.fullName}</p>
              <p className="text-sm text-earth-500">{priceLabel(booking)}</p>
            </div>
            <Input label="Start date *" type="date" value={form.startDate}
              min={new Date().toISOString().split("T")[0]}
              onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))} />
            {!isPackage && (
              <Input label="Days *" type="number" min="1" value={form.numberOfDays}
                onChange={e => setForm(f => ({ ...f, numberOfDays: e.target.value }))} />
            )}
            <Input label="Group size" type="number" min="1" value={form.groupSize}
              onChange={e => setForm(f => ({ ...f, groupSize: parseInt(e.target.value) || 1 }))} />
            <Textarea label="Route / notes (optional)" rows={3} value={form.itineraryNote}
              placeholder="Describe your route, experience level, special requirements..."
              onChange={e => setForm(f => ({ ...f, itineraryNote: e.target.value }))} />

            {(isPackage || parseInt(form.numberOfDays) > 0) && (
              <div className="bg-peak-50 border border-peak-100 rounded-xl p-4 text-sm">
                <div className="flex justify-between font-bold text-earth-900 text-base">
                  <span>Estimated total</span>
                  <span>NPR {estimatedTotal.toLocaleString()}</span>
                </div>
                {!isPackage && (
                  <p className="text-xs text-earth-400 mt-1">NPR {booking.ratesPerDay?.toLocaleString()} × {form.numberOfDays} day(s)</p>
                )}
                {isPackage && booking.packageDetails && (
                  <p className="text-xs text-earth-400 mt-1">{booking.packageDetails}</p>
                )}
              </div>
            )}
            <Button onClick={handleBook} loading={bookingLoading} className="w-full" size="lg">
              Confirm Hiring
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}

/* ── Guide Card ─────────────────────────────────────────────────────────── */
function GuideCard({ guide, onView, onBook }) {
  const availBadge = {
    "available":          "bg-green-100 text-green-700",
    "partially-available":"bg-yellow-100 text-yellow-700",
    "unavailable":        "bg-red-100 text-red-700",
  };
  return (
    <div className="card p-5 flex flex-col">
      {/* Avatar + name */}
      <div className="flex items-start gap-4 mb-4 cursor-pointer" onClick={onView}>
        <div className="w-16 h-16 rounded-2xl bg-earth-100 overflow-hidden shrink-0 border-2 border-earth-50">
          {guide.profileImage
            ? <img src={guide.profileImage} alt={guide.fullName} className="w-full h-full object-cover"/>
            : <div className="w-full h-full flex items-center justify-center text-3xl">🧗</div>}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <h3 className="font-display font-bold text-earth-900 truncate">{guide.fullName}</h3>
            {guide.isVerified
              ? <ShieldCheck size={14} className="text-green-600 shrink-0" title="Degree-verified"/>
              : <ShieldAlert size={14} className="text-yellow-500 shrink-0" title="Verification pending"/>}
          </div>
          <div className="flex items-center gap-1.5 mt-1">
            <StarRating value={guide.averageRating} size={12}/>
            <span className="text-xs text-earth-400">({guide.totalReviews || 0})</span>
          </div>
        </div>
        <span className={`badge text-xs capitalize shrink-0 ${availBadge[guide.availability] || "bg-earth-100 text-earth-500"}`}>
          {guide.availability?.replace("-"," ")}
        </span>
      </div>

      {/* Roles */}
      <div className="flex flex-wrap gap-1.5 mb-3">
        {guide.roles?.slice(0,3).map(r => (
          <span key={r} className="px-2 py-0.5 bg-peak-50 text-peak-700 rounded-full text-xs">
            {ROLE_LABELS[r] || r}
          </span>
        ))}
        {guide.roles?.length > 3 && (
          <span className="px-2 py-0.5 bg-earth-100 text-earth-400 rounded-full text-xs">
            +{guide.roles.length - 3}
          </span>
        )}
      </div>

      {guide.languages?.length > 0 && (
        <p className="flex items-center gap-1.5 text-xs text-earth-400 mb-4">
          <Globe size={11}/> {guide.languages.slice(0,3).join(", ")}
        </p>
      )}

      <div className="mt-auto">
        <p className="text-sm text-earth-500 mb-3">
          <span className="font-bold text-earth-900 text-base">{priceLabel(guide)}</span>
        </p>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" className="flex-1" onClick={onView}>View details</Button>
          <Button size="sm" className="flex-1"
            disabled={guide.availability === "unavailable"}
            onClick={() => onBook()}>
            {guide.availability === "unavailable" ? "Unavailable" : "Hire"}
          </Button>
        </div>
      </div>
    </div>
  );
}


function GuideDetail({ guide, onBook }) {
  const [showDegrees, setShowDegrees] = useState(false);
  const [showReviews, setShowReviews] = useState(false);
  const [postView, setPostView] = useState(null);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-start gap-5">
        <div className="w-24 h-24 rounded-2xl bg-earth-100 overflow-hidden shrink-0 border-2 border-earth-100">
          {guide.profileImage
            ? <img src={guide.profileImage} alt={guide.fullName} className="w-full h-full object-cover"/>
            : <div className="w-full h-full flex items-center justify-center text-4xl">🧗</div>}
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-display text-2xl font-bold text-earth-900">{guide.fullName}</h2>
            {guide.isVerified
              ? <span className="flex items-center gap-1 text-xs font-medium text-green-700 bg-green-50 px-2 py-0.5 rounded-full"><ShieldCheck size={12}/> Verified</span>
              : <span className="flex items-center gap-1 text-xs font-medium text-yellow-700 bg-yellow-50 px-2 py-0.5 rounded-full"><ShieldAlert size={12}/> Verification pending</span>}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm text-earth-500 mt-1">
            <span><StarRating value={guide.averageRating} size={14}/> ({guide.totalReviews} reviews)</span>
          </div>
          <div className="flex flex-wrap gap-2 mt-2">
            <span className={`badge capitalize text-xs ${guide.availability === "available" ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}`}>
              {guide.availability?.replace("-"," ")}
            </span>
            <span className="badge bg-peak-100 text-peak-800 text-xs font-bold">
              {priceLabel(guide)}
            </span>
          </div>
          {(guide.contactNumber || guide.contactEmail) && (
            <p className="text-xs text-earth-400 mt-2">
              {guide.contactNumber && <span className="mr-3">📞 {guide.contactNumber}</span>}
              {guide.contactEmail && <span>✉️ {guide.contactEmail}</span>}
            </p>
          )}
        </div>
      </div>

      {/* Bio / Description */}
      {guide.bio && <p className="text-earth-700 text-sm font-medium leading-relaxed">{guide.bio}</p>}
      {guide.description && <p className="text-earth-600 text-sm leading-relaxed">{guide.description}</p>}

      {/* Roles */}
      {guide.roles?.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-earth-400 uppercase tracking-wide mb-2">Roles</p>
          <div className="flex flex-wrap gap-2">
            {guide.roles.map(r => (
              <span key={r} className="flex items-center gap-1 px-3 py-1 bg-peak-50 text-peak-700 rounded-full text-sm">
                <Check size={11}/> {ROLE_LABELS[r] || r.replace("-"," ")}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Languages */}
      {guide.languages?.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-earth-400 uppercase tracking-wide mb-2">Languages</p>
          <div className="flex flex-wrap gap-2">
            {guide.languages.map(l => (
              <span key={l} className="px-3 py-1 bg-earth-100 text-earth-700 rounded-full text-sm">{l}</span>
            ))}
          </div>
        </div>
      )}

      {/* Service Areas */}
      {guide.serviceAreas?.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-earth-400 uppercase tracking-wide mb-2">Service Areas</p>
          <div className="flex flex-wrap gap-2">
            {guide.serviceAreas.map(a => (
              <span key={a} className="flex items-center gap-1 px-3 py-1 bg-earth-100 text-earth-600 rounded-full text-sm">
                <MapPin size={10}/> {a}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Experience */}
      {guide.experienceEntries?.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-earth-400 uppercase tracking-wide mb-2">Experience</p>
          <ul className="space-y-2">
            {guide.experienceEntries.map((x, i) => (
              <li key={i} className="text-sm text-earth-600 flex items-start gap-2">
                <Award size={14} className="text-summit-500 mt-0.5 shrink-0"/>
                <span>
                  <strong className="text-earth-900">{x.title}</strong>
                  {x.organization ? ` — ${x.organization}` : ""}{x.years ? ` · ${x.years} yr(s)` : ""}
                  {x.description ? <span className="block text-earth-400">{x.description}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Degrees / Qualifications */}
      {guide.degrees?.length > 0 && (
        <div>
          <button onClick={() => setShowDegrees(!showDegrees)}
            className="flex items-center gap-2 text-xs font-semibold text-earth-400 uppercase tracking-wide mb-2 hover:text-earth-600">
            Degrees &amp; Qualifications ({guide.degrees.length})
            {showDegrees ? <ChevronUp size={13}/> : <ChevronDown size={13}/>}
          </button>
          {showDegrees && (
            <div className="space-y-2">
              {guide.degrees.map((d, i) => (
                <div key={i} className="flex items-center gap-3 bg-earth-50 rounded-xl px-4 py-2.5">
                  <Award size={16} className="text-summit-500 shrink-0"/>
                  <div>
                    <p className="font-medium text-earth-900 text-sm">{d.title}</p>
                    {d.institution && (
                      <p className="text-xs text-earth-400">
                        {d.institution}{d.year ? ` · ${d.year}` : ""}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Posts — places this guide has visited */}
      {guide.posts?.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-earth-400 uppercase tracking-wide mb-2">
            <ImageIcon size={12} className="inline mr-1"/> Places visited
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {guide.posts.map((p) => (
              <button key={p._id} onClick={() => setPostView(p)}
                className="text-left rounded-xl overflow-hidden border border-earth-100 hover:border-peak-300 transition-colors">
                {p.images?.[0]
                  ? <img src={p.images[0]} alt={p.title} className="w-full h-24 object-cover"/>
                  : <div className="w-full h-24 bg-earth-50 flex items-center justify-center text-2xl">🏔</div>}
                <div className="p-2">
                  <p className="text-xs font-semibold text-earth-900 truncate">{p.title}</p>
                  {p.location && <p className="text-[11px] text-earth-400 truncate">📍 {p.location}</p>}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Live field updates */}
      {guide.conditionUpdates?.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <p className="font-semibold text-amber-800 text-sm mb-2">📡 Latest field reports from this guide</p>
          {guide.conditionUpdates.slice(-2).reverse().map((u, i) => (
            <div key={i} className="text-xs text-amber-700 mb-1.5 leading-relaxed">
              {u.region && <span className="font-semibold">{u.region}: </span>}
              {u.weather && <span className="mr-2">🌤 {u.weather}</span>}
              {u.trailCondition && <span className="mr-2">🥾 {u.trailCondition}</span>}
              {u.typicalDuration && <span className="mr-2">⏱ {u.typicalDuration}</span>}
              {u.note && <span>{u.note}</span>}
              <span className="text-amber-400 ml-1">({new Date(u.updatedAt).toLocaleDateString()})</span>
            </div>
          ))}
        </div>
      )}

      {/* Reviews */}
      {guide.reviews?.length > 0 && (
        <div>
          <button onClick={() => setShowReviews(!showReviews)}
            className="flex items-center gap-2 text-xs font-semibold text-earth-400 uppercase tracking-wide mb-2 hover:text-earth-600">
            Reviews ({guide.totalReviews})
            {showReviews ? <ChevronUp size={13}/> : <ChevronDown size={13}/>}
          </button>
          {showReviews && (
            <div className="space-y-3">
              {guide.reviews.map((r, i) => (
                <div key={i} className="border border-earth-100 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 bg-peak-100 rounded-full flex items-center justify-center text-peak-700 text-xs font-semibold">
                        {r.user?.firstName?.[0]}
                      </div>
                      <span className="font-medium text-earth-900 text-sm">{r.user?.firstName} {r.user?.lastName}</span>
                    </div>
                    <StarRating value={r.review?.rating} size={13}/>
                  </div>
                  {r.review?.comment && (
                    <p className="text-earth-600 text-sm">"{r.review.comment}"</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-3 pt-2">
        <Button onClick={onBook} className="flex-1" size="lg"
          disabled={guide.availability === "unavailable"}>
          {guide.availability === "unavailable" ? "Currently Unavailable" : "Hire this guide"}
        </Button>
        {guide.owner?._id && (
          <MessageButton
            recipientId={guide.owner._id}
            recipientName={guide.fullName?.split(" ")[0]}
            serviceType="guide" serviceId={guide._id}
            size="lg" className="flex-1 justify-center" />
        )}
      </div>

      {/* Post viewer */}
      <Modal open={!!postView} onClose={() => setPostView(null)} title={postView?.title || ""} maxWidth="max-w-lg">
        {postView && (
          <div className="space-y-3">
            {postView.images?.length > 0 && (
              <div className="grid gap-2 grid-cols-2">
                {postView.images.map((img, i) => (
                  <img key={i} src={img} alt="" className="rounded-xl w-full h-32 object-cover"/>
                ))}
              </div>
            )}
            {postView.location && <p className="text-sm text-earth-500">📍 {postView.location}</p>}
            {postView.description && <p className="text-sm text-earth-600 leading-relaxed">{postView.description}</p>}
          </div>
        )}
      </Modal>
    </div>
  );
}
