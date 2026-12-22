import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../context/AuthContext";
import { hotelAPI, transportAPI, rentalAPI, guideAPI, bookingAPI } from "../../../lib/services";
import api from "../../../lib/axios";
import { Button, Badge, Spinner, EmptyState, Modal, Input, Select, Textarea } from "../../../components/ui/index";
import { Hotel, Bus, Wrench, Users, PlusCircle, Pencil, Trash2,
         CalendarDays, CheckCircle, XCircle, Clock, X, PlusSquare, Radio,
         ShieldCheck, ShieldAlert } from "lucide-react";
import FieldReportTab from "../../field-reports/components/FieldReportForm";
import HotelForm from "../../hotels/components/HotelForm";
import TransportForm from "../../transport/components/TransportForm";
import GuideForm, { ROLE_LABELS } from "../../guides/components/GuideForm";
import toast from "react-hot-toast";

const ROLE_CONFIG = {
  hotelPartner:     { label: "Hotel",     icon: Hotel,  api: hotelAPI,     serviceType: "hotel"     },
  transportPartner: { label: "Transport", icon: Bus,    api: transportAPI, serviceType: "transport" },
  rentalPartner:    { label: "Rental",    icon: Wrench, api: rentalAPI,    serviceType: "rental"    },
  guidePartner:     { label: "Guide",     icon: Users,  api: guideAPI,     serviceType: "guide"     },
};

export default function ProfessionalDashboard() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState("listings");
  const [showForm, setShowForm] = useState(false);
  const cfg = ROLE_CONFIG[user?.role];
  const isApproved = user?.approvalStatus === "approved";
  if (!cfg) return <div className="p-10 text-center text-earth-500">Unknown professional role.</div>;
  if (!isApproved) return <PendingApproval status={user?.approvalStatus} />;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="font-display text-3xl font-bold text-earth-900 mb-1">{cfg.label} Dashboard</h1>
          <p className="text-earth-500">Welcome, {user.firstName}.</p>
        </div>
        {tab === "listings" && cfg.serviceType !== "guide" && (
          <Button onClick={() => setShowForm(true)} className="flex items-center gap-2">
            <PlusCircle size={18} /> Add listing
          </Button>
        )}
      </div>

      <div className="flex gap-1 mb-8 border-b border-earth-100">
        {[
          { key: "listings",  label: "My Listings" },
          { key: "bookings",  label: "Bookings" },
          { key: "reports",   label: "🔴 Live Reports" },
          { key: "analytics", label: "📊 Analytics" },
        ].map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-5 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${tab === t.key ? "border-peak-600 text-peak-700" : "border-transparent text-earth-500 hover:text-earth-700"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "listings" && <ListingsTab cfg={cfg} showForm={showForm} setShowForm={setShowForm} qc={qc} />}
      {tab === "bookings"  && <BookingsTab />}
      {tab === "reports"   && <FieldReportTab />}
      {tab === "analytics" && <AnalyticsTab serviceType={cfg.serviceType} />}
    </div>
  );
}

function PendingApproval({ status }) {
  return (
    <div className="max-w-lg mx-auto py-24 text-center px-4">
      <div className="w-20 h-20 bg-yellow-100 rounded-3xl flex items-center justify-center mx-auto mb-6">
        <Clock size={36} className="text-yellow-600" />
      </div>
      <h2 className="font-display text-2xl font-bold text-earth-900 mb-3">
        {status === "rejected" ? "Application rejected" : "Application under review"}
      </h2>
      <p className="text-earth-500 text-sm leading-relaxed">
        {status === "rejected"
          ? "Your professional application was rejected. Please contact support for more information."
          : "Our team is reviewing your submitted documents. You'll receive an email once approved — usually within 24 hours."}
      </p>
    </div>
  );
}

function ListingsTab({ cfg, showForm, setShowForm, qc }) {
  // Guides have a single profile (with roles/posts/degrees) rather than a
  // list of listings — handled by its own dedicated tab below.
  if (cfg.serviceType === "guide") {
    return <GuideListingsTab cfg={cfg} showForm={showForm} setShowForm={setShowForm} qc={qc} />;
  }

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["partnerListings", cfg.serviceType],
    queryFn: async () => {
      if (cfg.serviceType === "guide") {
        try {
          const r = await guideAPI.getMyProfile();
          return r.data.data ? [r.data.data] : [];
        } catch { return []; }
      }
      const r = await cfg.api.getMy();
      return r.data.data || [];
    },
  });
  const [editing, setEditing] = useState(null);

  const handleDelete = async (id) => {
    if (!window.confirm("Remove this listing?")) return;
    try { await cfg.api.delete(id); toast.success("Listing removed."); qc.invalidateQueries({ queryKey: ["partnerListings"], exact: false }); }
    catch { toast.error("Could not remove."); }
  };

  return (
    <>
      {isLoading ? (
        <div className="flex justify-center py-16"><Spinner size="lg" /></div>
      ) : items.filter(Boolean).length === 0 ? (
        <EmptyState icon={cfg.icon} title={`No ${cfg.label.toLowerCase()}s yet`}
          description="Add your first listing to start receiving bookings."
          action={<Button onClick={() => setShowForm(true)}>Add listing</Button>} />
      ) : (
        <div className="grid sm:grid-cols-2 gap-5">
          {items.filter(Boolean).map(item => (
            <div key={item._id} className="card p-5">
              <div className="flex items-start justify-between mb-3">
                <h3 className="font-semibold text-earth-900">{item.name || item.vehicleName}</h3>
                <div className="flex gap-2">
                  <button onClick={() => setEditing(item)} className="p-1.5 rounded-lg hover:bg-earth-100 text-earth-500"><Pencil size={15}/></button>
                  {cfg.api.delete && <button onClick={() => handleDelete(item._id)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-400"><Trash2 size={15}/></button>}
                </div>
              </div>
              <p className="text-xs text-earth-400 line-clamp-2 mb-3">{item.description}</p>
              {item.location && <p className="text-xs text-earth-400 mb-1">📍 {item.location.district}</p>}
              {item.route    && <p className="text-xs text-earth-400 mb-1">🚌 {item.route.from} → {item.route.to}</p>}
              <Badge label={item.isActive === false ? "Inactive" : "Active"} color={item.isActive === false ? "cancelled" : "confirmed"} />
            </div>
          ))}
        </div>
      )}
      {cfg.serviceType === "hotel" ? (
        <Modal open={showForm || !!editing} onClose={() => { setShowForm(false); setEditing(null); }}
          title={editing ? "Edit hotel" : "Add hotel"} maxWidth="max-w-2xl">
          <HotelFormWrapper cfg={cfg} editing={editing} qc={qc}
            onClose={() => { setShowForm(false); setEditing(null); }} />
        </Modal>
      ) : cfg.serviceType === "transport" ? (
        <Modal open={showForm || !!editing} onClose={() => { setShowForm(false); setEditing(null); }}
          title={editing ? "Edit transport" : "Add transport"} maxWidth="max-w-2xl">
          <TransportFormWrapper cfg={cfg} editing={editing} qc={qc}
            onClose={() => { setShowForm(false); setEditing(null); }} />
        </Modal>
      ) : (
        <ListingForm open={showForm || !!editing} onClose={() => { setShowForm(false); setEditing(null); }}
          cfg={cfg} editing={editing} qc={qc} />
      )}
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// GUIDE DASHBOARD — single profile (roles, pricing, degrees) + posts gallery
// ═══════════════════════════════════════════════════════════════════════════
function GuideListingsTab({ cfg, showForm, setShowForm, qc }) {
  const { data: profile, isLoading } = useQuery({
    queryKey: ["partnerListings", "guide"],
    queryFn: () => guideAPI.getMyProfile().then(r => r.data.data).catch(() => null),
  });
  const [editing, setEditing] = useState(false);
  const [showPostForm, setShowPostForm] = useState(false);

  if (isLoading) return <div className="flex justify-center py-16"><Spinner size="lg"/></div>;

  if (!profile) {
    return (
      <>
        <EmptyState icon={cfg.icon} title="No guide profile yet"
          description="Create your guide profile so tourists can find and hire you."
          action={<Button onClick={() => setShowForm(true)}>Create profile</Button>} />
        <Modal open={showForm} onClose={() => setShowForm(false)} title="Create guide profile" maxWidth="max-w-2xl">
          <GuideFormWrapper editing={null} qc={qc} onClose={() => setShowForm(false)} />
        </Modal>
      </>
    );
  }

  return (
    <div className="space-y-8">
      {/* Profile summary */}
      <div className="card p-6">
        <div className="flex items-start gap-5 flex-wrap sm:flex-nowrap">
          <div className="w-20 h-20 rounded-2xl bg-earth-100 overflow-hidden shrink-0 border-2 border-earth-50">
            {profile.profileImage
              ? <img src={profile.profileImage} alt={profile.fullName} className="w-full h-full object-cover"/>
              : <div className="w-full h-full flex items-center justify-center text-3xl">🧗</div>}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <h3 className="font-display text-lg font-bold text-earth-900">{profile.fullName}</h3>
              {profile.isVerified
                ? <span className="flex items-center gap-1 text-xs font-medium text-green-700 bg-green-50 px-2 py-0.5 rounded-full"><ShieldCheck size={12}/> Verified</span>
                : <span className="flex items-center gap-1 text-xs font-medium text-yellow-700 bg-yellow-50 px-2 py-0.5 rounded-full"><ShieldAlert size={12}/> Verification pending</span>}
            </div>
            <p className="text-sm text-earth-500 line-clamp-2 mb-2">{profile.bio}</p>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {profile.roles?.map(r => (
                <span key={r} className="px-2 py-0.5 bg-peak-50 text-peak-700 rounded-full text-xs">{ROLE_LABELS[r] || r}</span>
              ))}
            </div>
            <p className="text-sm font-semibold text-earth-800">
              {profile.pricingType === "package"
                ? `NPR ${profile.packagePrice?.toLocaleString()} (package)`
                : `NPR ${profile.ratesPerDay?.toLocaleString()}/day`}
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setEditing(true)} className="flex items-center gap-1.5 shrink-0">
            <Pencil size={14}/> Edit profile
          </Button>
        </div>
        {profile.verificationNote && !profile.isVerified && (
          <p className="text-xs text-red-500 mt-3 bg-red-50 rounded-lg px-3 py-2">Admin note: {profile.verificationNote}</p>
        )}
      </div>

      {/* Posts */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-lg font-bold text-earth-900">My Posts</h3>
          <Button size="sm" onClick={() => setShowPostForm(true)} className="flex items-center gap-1.5">
            <PlusSquare size={15}/> New post
          </Button>
        </div>
        {!profile.posts?.length ? (
          <p className="text-earth-400 text-sm">Share places you've taken tourists — posts appear on your public profile for tourists to view.</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {profile.posts.map(post => (
              <GuidePostCard key={post._id} post={post} qc={qc} />
            ))}
          </div>
        )}
      </div>

      <Modal open={editing} onClose={() => setEditing(false)} title="Edit guide profile" maxWidth="max-w-2xl">
        <GuideFormWrapper editing={profile} qc={qc} onClose={() => setEditing(false)} />
      </Modal>
      <Modal open={showPostForm} onClose={() => setShowPostForm(false)} title="New post" maxWidth="max-w-lg">
        <GuidePostForm qc={qc} onClose={() => setShowPostForm(false)} />
      </Modal>
    </div>
  );
}

function GuideFormWrapper({ editing, qc, onClose }) {
  const [loading, setLoading] = useState(false);
  const handleSubmit = async (fd) => {
    try {
      setLoading(true);
      if (editing) {
        await guideAPI.update(fd);
        toast.success("Guide profile updated.");
      } else {
        await guideAPI.create(fd);
        toast.success("Guide profile created!");
      }
      qc.invalidateQueries({ queryKey: ["partnerListings", "guide"] });
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save.");
    } finally { setLoading(false); }
  };
  return <GuideForm editing={editing} loading={loading} onSubmit={handleSubmit} onClose={onClose} />;
}

function GuidePostCard({ post, qc }) {
  const handleDelete = async () => {
    if (!window.confirm("Remove this post?")) return;
    try {
      await guideAPI.deletePost(post._id);
      toast.success("Post removed.");
      qc.invalidateQueries({ queryKey: ["partnerListings", "guide"] });
    } catch { toast.error("Could not remove."); }
  };
  return (
    <div className="card overflow-hidden">
      {post.images?.[0] && <img src={post.images[0]} alt={post.title} className="w-full h-32 object-cover"/>}
      <div className="p-4">
        <p className="font-semibold text-earth-900 text-sm mb-1">{post.title}</p>
        {post.location && <p className="text-xs text-earth-400 mb-1">📍 {post.location}</p>}
        {post.description && <p className="text-xs text-earth-500 line-clamp-2 mb-2">{post.description}</p>}
        <button onClick={handleDelete} className="text-xs text-red-400 hover:text-red-600 flex items-center gap-1">
          <Trash2 size={12}/> Remove
        </button>
      </div>
    </div>
  );
}

function GuidePostForm({ qc, onClose }) {
  const [loading, setLoading] = useState(false);
  const handleSubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      setLoading(true);
      await guideAPI.addPost(fd);
      toast.success("Post published.");
      qc.invalidateQueries({ queryKey: ["partnerListings", "guide"] });
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to post.");
    } finally { setLoading(false); }
  };
  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input label="Title *" name="title" required placeholder="e.g. Sunrise at Poon Hill"/>
      <Input label="Location" name="location" placeholder="e.g. Poon Hill, Annapurna"/>
      <Textarea label="Description" name="description" rows={3} placeholder="Tell tourists about this trip..."/>
      <div>
        <label className="label">Photos</label>
        <input type="file" name="images" accept="image/*" multiple
          className="input-field file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-earth-100 file:text-sm"/>
      </div>
      <div className="flex gap-3 pt-2">
        <Button type="button" variant="secondary" onClick={onClose} className="flex-1">Cancel</Button>
        <Button type="submit" loading={loading} className="flex-1">Publish</Button>
      </div>
    </form>
  );
}


// Generic listing form — now only used for the "rental" role (hotel,
// transport and guide each have their own dedicated form/wrapper above).
function ListingForm({ open, onClose, cfg, editing, qc }) {
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      setLoading(true);
      editing ? await cfg.api.update(editing._id, fd) : await cfg.api.create(fd);
      toast.success(editing ? "Listing updated." : "Listing added!");
      qc.invalidateQueries({ queryKey: ["partnerListings"], exact: false });
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save.");
    } finally { setLoading(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title={`${editing ? "Edit" : "Add"} ${cfg.label}`} maxWidth="max-w-xl">
      <form onSubmit={handleSubmit} className="space-y-4">
        <DynamicFields role={cfg.serviceType} editing={editing} />

        <div>
          <label className="label">Images (optional)</label>
          <input type="file" name="images" multiple accept="image/*"
            className="input-field file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-earth-100 file:text-sm" />
        </div>
        <div className="flex gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={onClose} className="flex-1">Cancel</Button>
          <Button type="submit" loading={loading} className="flex-1">{editing ? "Save changes" : "Add listing"}</Button>
        </div>
      </form>
    </Modal>
  );
}

function DynamicFields({ role, editing: e }) {
  if (role === "hotel") return (<>
    <Input label="Hotel name *" name="name" defaultValue={e?.name} required />
    <Textarea label="Description *" name="description" defaultValue={e?.description} required />
    <div className="grid grid-cols-2 gap-3">
      <Input label="District *" name="district" defaultValue={e?.location?.district} required />
      <Input label="Address *"  name="address"  defaultValue={e?.location?.address}  required />
    </div>
    <div className="grid grid-cols-2 gap-3">
      <Select label="Category" name="category" defaultValue={e?.category}>
        {["hotel","guesthouse","teahouse","lodge","resort","homestay"].map(c => <option key={c} value={c} className="capitalize">{c}</option>)}
      </Select>
      <Select label="Star rating" name="starRating" defaultValue={e?.starRating}>
        <option value="">No rating</option>
        {[1,2,3,4,5].map(n => <option key={n} value={n}>{n} Star{n>1?"s":""}</option>)}
      </Select>
    </div>
    <div className="grid grid-cols-2 gap-3">
      <Input label="Contact phone" name="contactPhone" defaultValue={e?.contactPhone} />
      <Input label="Contact email" name="contactEmail" defaultValue={e?.contactEmail} />
    </div>
    {/* Image Upload Sections */}
    <div className="space-y-3 pt-1">
      <p className="text-sm font-semibold text-earth-700">Photos</p>
      <div className="grid gap-3">
        <div>
          <label className="label">🖼 Cover / Thumbnail image <span className="text-earth-400 font-normal">(shown on listing card)</span></label>
          <input type="file" name="coverImage" accept="image/*"
            className="input-field file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-peak-50 file:text-peak-700 file:text-sm" />
          {e?.coverImage && <img src={e.coverImage} alt="current cover" className="mt-2 h-20 rounded-lg object-cover"/>}
        </div>
        <div>
          <label className="label">🛏 Room images <span className="text-earth-400 font-normal">(up to 10)</span></label>
          <input type="file" name="roomImages" accept="image/*" multiple
            className="input-field file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-blue-50 file:text-blue-700 file:text-sm" />
          {e?.roomImages?.length > 0 && (
            <div className="flex gap-2 mt-2 flex-wrap">
              {e.roomImages.map((img,i) => <img key={i} src={img} alt="" className="h-14 w-20 rounded object-cover"/>)}
            </div>
          )}
        </div>
        <div>
          <label className="label">🏔 Surroundings / Exterior images <span className="text-earth-400 font-normal">(up to 10)</span></label>
          <input type="file" name="surroundingImages" accept="image/*" multiple
            className="input-field file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-green-50 file:text-green-700 file:text-sm" />
          {e?.surroundingImages?.length > 0 && (
            <div className="flex gap-2 mt-2 flex-wrap">
              {e.surroundingImages.map((img,i) => <img key={i} src={img} alt="" className="h-14 w-20 rounded object-cover"/>)}
            </div>
          )}
        </div>
        <div>
          <label className="label">🍳 Breakfast / Food images <span className="text-earth-400 font-normal">(up to 10)</span></label>
          <input type="file" name="breakfastImages" accept="image/*" multiple
            className="input-field file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-orange-50 file:text-orange-700 file:text-sm" />
          {e?.breakfastImages?.length > 0 && (
            <div className="flex gap-2 mt-2 flex-wrap">
              {e.breakfastImages.map((img,i) => <img key={i} src={img} alt="" className="h-14 w-20 rounded object-cover"/>)}
            </div>
          )}
        </div>
      </div>
    </div>
  </>);

  if (role === "transport") return (<>
    <div className="grid grid-cols-2 gap-3">
      <Select label="Vehicle type *" name="type" defaultValue={e?.type} required>
        {["bus","jeep","van","car","helicopter","microbus"].map(t => <option key={t} value={t}>{t}</option>)}
      </Select>
      <Input label="Vehicle name *" name="vehicleName" defaultValue={e?.vehicleName} required />
    </div>
    <Input label="Registration no. *" name="registrationNumber" defaultValue={e?.registrationNumber} required />
    <div className="grid grid-cols-2 gap-3">
      <Input label="From *" name="from" defaultValue={e?.route?.from} required />
      <Input label="To *"   name="to"   defaultValue={e?.route?.to}   required />
    </div>
    <Input label="Capacity (seats) *" name="capacity" type="number" min="1" defaultValue={e?.capacity} required />
  </>);

  if (role === "rental") return (<>
    <Input label="Item name *" name="name" defaultValue={e?.name} required />
    <Textarea label="Description *" name="description" defaultValue={e?.description} required />
    <div className="grid grid-cols-2 gap-3">
      <Select label="Category *" name="category" defaultValue={e?.category} required>
        {["camera","trekking-gear","bike","camping","climbing","clothing","other"].map(c => <option key={c} value={c}>{c.replace("-"," ")}</option>)}
      </Select>
      <Input label="Brand" name="brand" defaultValue={e?.brand} />
    </div>
    <div className="grid grid-cols-2 gap-3">
      <Input label="Price/day (NPR) *" name="pricePerDay" type="number" min="0" defaultValue={e?.pricing?.perDay} required />
      <Input label="Total stock *"     name="totalStock"  type="number" min="1" defaultValue={e?.totalStock}      required />
    </div>
    <Input label="Pickup location *" name="pickupLocation" defaultValue={e?.pickupLocation} required />
  </>);

  return null;
}

function BookingsTab() {
  const qc = useQueryClient();
  const [status, setStatus] = useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["partnerBookings", status],
    queryFn: () => bookingAPI.getPartnerBookings({ status, limit: 20 }).then(r => r.data),
  });

  const handleStatus = async (id, newStatus, note) => {
    try {
      await bookingAPI.updateStatus(id, { status: newStatus, partnerNote: note });
      toast.success(`Booking marked as ${newStatus}.`);
      qc.invalidateQueries({ queryKey: ["partnerBookings"] });
    } catch { toast.error("Could not update."); }
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-6">
        {["","pending","confirmed","completed","cancelled"].map(s => (
          <button key={s} onClick={() => setStatus(s)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium capitalize transition-colors ${status === s ? "bg-peak-600 text-white" : "bg-earth-100 text-earth-600 hover:bg-earth-200"}`}>
            {s || "All"}
          </button>
        ))}
      </div>
      {isLoading ? <div className="flex justify-center py-16"><Spinner size="lg"/></div>
        : !data?.data?.length
        ? <EmptyState icon={CalendarDays} title="No bookings yet" description="Customer bookings appear here." />
        : (
          <div className="space-y-4">
            {data.data.map(b => {
              const name = b.service?.name || b.service?.vehicleName || b.service?.fullName || "Service";
              return (
                <div key={b._id} className="card p-5">
                  <div className="flex items-start justify-between gap-4 mb-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <Badge label={b.serviceType}/> <Badge label={b.status}/>
                      </div>
                      <p className="font-semibold text-earth-900">{name}</p>
                      <p className="text-sm text-earth-500">{b.user?.firstName} {b.user?.lastName} · {b.user?.email}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-earth-900">NPR {b.totalAmount?.toLocaleString()}</p>
                      <p className="text-xs text-earth-400">{new Date(b.createdAt).toLocaleDateString()}</p>
                    </div>
                  </div>
                  {b.status === "pending" && (
                    <div className="flex gap-2">
                      <Button size="sm" className="flex items-center gap-1.5" onClick={() => handleStatus(b._id, "confirmed", "Confirmed by partner.")}>
                        <CheckCircle size={14}/> Confirm
                      </Button>
                      <Button size="sm" variant="danger" className="flex items-center gap-1.5" onClick={() => handleStatus(b._id, "cancelled", "Rejected by partner.")}>
                        <XCircle size={14}/> Reject
                      </Button>
                    </div>
                  )}
                  {b.status === "confirmed" && (
                    <Button size="sm" variant="secondary" onClick={() => handleStatus(b._id, "completed", "Service completed.")}>
                      Mark completed
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )
      }
    </div>
  );
}

// ── HotelForm wrapper with submit logic ───────────────────────────────────
function HotelFormWrapper({ cfg, editing, qc, onClose }) {
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (fd) => {
    try {
      setLoading(true);
      if (editing) {
        await cfg.api.update(editing._id, fd);
        toast.success("Hotel updated.");
      } else {
        await cfg.api.create(fd);
        toast.success("Hotel listed!");
      }
      qc.invalidateQueries({ queryKey: ["partnerListings"], exact: false });
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save.");
    } finally { setLoading(false); }
  };

  return (
    <HotelForm editing={editing} cfg={cfg} loading={loading}
      onSubmit={handleSubmit} onClose={onClose} />
  );
}


function TransportFormWrapper({ cfg, editing, qc, onClose }) {
  const [loading, setLoading] = useState(false);
  const handleSubmit = async (fd) => {
    try {
      setLoading(true);
      if (editing) {
        await cfg.api.update(editing._id, fd);
        toast.success("Transport updated.");
      } else {
        await cfg.api.create(fd);
        toast.success("Transport listed!");
      }
      qc.invalidateQueries({ queryKey: ["partnerListings"], exact: false });
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save.");
    } finally { setLoading(false); }
  };
  return <TransportForm editing={editing} loading={loading} onSubmit={handleSubmit} onClose={onClose} />;
}

export function AnalyticsTab({ serviceType }) {
  const { data, isLoading } = useQuery({
    queryKey: ["partnerAnalytics", serviceType],
    queryFn: () => bookingAPI.getPartnerBookings({ limit: 100 }).then(r => r.data),
  });

  if (isLoading) return <div className="flex justify-center py-16"><Spinner size="lg"/></div>;

  const bookings = data?.data || [];
  const total     = bookings.length;
  const confirmed = bookings.filter(b => b.status === "confirmed").length;
  const completed = bookings.filter(b => b.status === "completed").length;
  const pending   = bookings.filter(b => b.status === "pending").length;
  const cancelled = bookings.filter(b => b.status === "cancelled").length;
  const revenue   = bookings
    .filter(b => ["confirmed","completed"].includes(b.status))
    .reduce((s, b) => s + (b.totalAmount || 0), 0);

  const activeBookings = bookings.filter(b => b.status === "confirmed");

  return (
    <div className="space-y-6">
      {/* KPI row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {[
          { label: "Total bookings", value: total,     color: "bg-blue-50 text-blue-800 border-blue-200"   },
          { label: "Pending",        value: pending,   color: "bg-yellow-50 text-yellow-800 border-yellow-200" },
          { label: "Confirmed",      value: confirmed, color: "bg-peak-50 text-peak-800 border-peak-200"   },
          { label: "Completed",      value: completed, color: "bg-green-50 text-green-800 border-green-200" },
          { label: "Cancelled",      value: cancelled, color: "bg-red-50 text-red-800 border-red-200"       },
        ].map(k => (
          <div key={k.label} className={`rounded-xl border p-4 text-center ${k.color}`}>
            <p className="text-2xl font-bold">{k.value}</p>
            <p className="text-xs font-medium mt-0.5">{k.label}</p>
          </div>
        ))}
      </div>

      {/* Revenue */}
      <div className="bg-gradient-to-r from-peak-600 to-peak-800 rounded-2xl p-5 text-white">
        <p className="text-sm opacity-80">Total revenue (confirmed + completed)</p>
        <p className="text-3xl font-bold mt-1">NPR {revenue.toLocaleString()}</p>
      </div>

      {/* Active bookings detail */}
      <div>
        <h3 className="font-display text-lg font-bold text-earth-900 mb-3">
          Active Bookings ({confirmed})
        </h3>
        {!activeBookings.length ? (
          <p className="text-earth-400 text-sm">No confirmed bookings right now.</p>
        ) : (
          <div className="space-y-3">
            {activeBookings.map(b => (
              <div key={b._id} className="card p-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Badge label={b.status}/>
                      <Badge label={b.payment?.status || "pending"} color="confirmed"/>
                    </div>
                    <p className="font-semibold text-earth-900 text-sm">
                      {b.user?.firstName} {b.user?.lastName}
                    </p>
                    <p className="text-xs text-earth-400">{b.user?.email}</p>

                    {/* Hotel-specific */}
                    {b.serviceType === "hotel" && b.details && (
                      <div className="mt-2 text-xs text-earth-500 space-y-0.5">
                        <p>🛏 Room: {b.details.roomType} · {b.details.numberOfRooms} room(s)</p>
                        <p>👥 Guests: {b.details.guests}</p>
                        <p>📅 Check-in: {b.details.checkIn ? new Date(b.details.checkIn).toLocaleDateString() : "—"}</p>
                        <p>📅 Check-out: {b.details.checkOut ? new Date(b.details.checkOut).toLocaleDateString() : "—"}</p>
                      </div>
                    )}

                    {/* Transport-specific */}
                    {b.serviceType === "transport" && b.details && (
                      <div className="mt-2 text-xs text-earth-500 space-y-0.5">
                        <p>🎟 Seats: {b.details.numberOfSeats} · {b.details.tripType}</p>
                        <p>📅 Travel: {b.details.travelDate ? new Date(b.details.travelDate).toLocaleDateString() : "—"}</p>
                        {b.details.returnDate && <p>🔄 Return: {new Date(b.details.returnDate).toLocaleDateString()}</p>}
                      </div>
                    )}

                    {/* Guide-specific */}
                    {b.serviceType === "guide" && b.details && (
                      <div className="mt-2 text-xs text-earth-500 space-y-0.5">
                        <p>📅 Start: {b.details.startDate ? new Date(b.details.startDate).toLocaleDateString() : "—"}</p>
                        <p>⏱ Days: {b.details.numberOfDays} · Group: {b.details.groupSize}</p>
                      </div>
                    )}

                    {/* Rental-specific */}
                    {b.serviceType === "rental" && b.details && (
                      <div className="mt-2 text-xs text-earth-500 space-y-0.5">
                        <p>📦 Qty: {b.details.quantity} · {b.details.rentalType}</p>
                        <p>📅 From: {b.details.startDate ? new Date(b.details.startDate).toLocaleDateString() : "—"}</p>
                      </div>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-bold text-earth-900">NPR {b.totalAmount?.toLocaleString()}</p>
                    <p className="text-xs text-earth-400 mt-0.5">{new Date(b.createdAt).toLocaleDateString()}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* All bookings table */}
      <div>
        <h3 className="font-display text-lg font-bold text-earth-900 mb-3">All Bookings</h3>
        {!bookings.length ? (
          <p className="text-earth-400 text-sm">No bookings yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-earth-100 text-left text-earth-400 text-xs uppercase">
                  <th className="pb-2 pr-4">Customer</th>
                  <th className="pb-2 pr-4">Amount</th>
                  <th className="pb-2 pr-4">Status</th>
                  <th className="pb-2 pr-4">Payment</th>
                  <th className="pb-2">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-earth-50">
                {bookings.map(b => (
                  <tr key={b._id} className="hover:bg-earth-50 transition-colors">
                    <td className="py-2.5 pr-4 font-medium text-earth-900">
                      {b.user?.firstName} {b.user?.lastName}
                    </td>
                    <td className="py-2.5 pr-4 font-semibold">NPR {b.totalAmount?.toLocaleString()}</td>
                    <td className="py-2.5 pr-4"><Badge label={b.status}/></td>
                    <td className="py-2.5 pr-4"><Badge label={b.payment?.status || "pending"}/></td>
                    <td className="py-2.5 text-earth-400 text-xs">{new Date(b.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
