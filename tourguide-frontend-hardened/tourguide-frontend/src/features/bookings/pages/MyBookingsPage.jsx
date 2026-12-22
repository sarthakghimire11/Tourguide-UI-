import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Star } from "lucide-react";
import { bookingAPI } from "../../../lib/services";
import { Button, Badge, Spinner, EmptyState, Pagination, Modal, StarRating } from "../../../components/ui/index";
import EsewaPayButton from "../../payments/components/EsewaPayButton";
import { apiError } from "../../../lib/errors";
import toast from "react-hot-toast";

const STATUS_TABS = ["", "pending", "confirmed", "completed", "cancelled"];

export default function MyBookings() {
  const qc = useQueryClient();
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [review, setReview] = useState({ rating: 5, comment: "" });
  const [reviewLoading, setReviewLoading] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ["myBookings", status, page],
    queryFn: () => bookingAPI.getMy({ status, page, limit: 10 }).then((r) => r.data),
  });

  const handleCancel = async () => {
    try {
      await bookingAPI.cancel(cancelTarget, "Cancelled by user");
      toast.success("Booking cancelled.");
      qc.invalidateQueries({ queryKey: ["myBookings"] });
      setCancelTarget(null);
    } catch (err) {
      toast.error(apiError(err, "Could not cancel."));
    }
  };

  const handleReview = async () => {
    if (!review.rating) { toast.error("Select a rating."); return; }
    try {
      setReviewLoading(true);
      await bookingAPI.review(reviewTarget._id, review);
      toast.success("Review submitted!");
      qc.invalidateQueries({ queryKey: ["myBookings"] });
      setReviewTarget(null);
    } catch (err) {
      toast.error(apiError(err, "Could not submit review."));
    } finally {
      setReviewLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="section-title mb-6">My Bookings</h1>

      {/* Status tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        {STATUS_TABS.map((s) => (
          <button key={s} onClick={() => { setStatus(s); setPage(1); }}
            className={`px-4 py-1.5 rounded-full text-sm font-medium capitalize transition-colors ${status === s ? "bg-peak-600 text-white" : "bg-earth-100 text-earth-600 hover:bg-earth-200"}`}>
            {s || "All"}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20"><Spinner size="lg" /></div>
      ) : data?.data?.length === 0 ? (
        <EmptyState icon={CalendarDays} title="No bookings yet" description="Start by exploring hotels, guides and transport." />
      ) : (
        <>
          <div className="space-y-4">
            {data?.data?.map((b) => (
              <BookingCard key={b._id} booking={b}
                onCancel={() => setCancelTarget(b._id)}
                onReview={() => setReviewTarget(b)} />
            ))}
          </div>
          <Pagination page={page} pages={data?.pagination?.pages || 1} onChange={setPage} />
        </>
      )}

      {/* Cancel confirm */}
      <Modal open={!!cancelTarget} onClose={() => setCancelTarget(null)} title="Cancel booking?" maxWidth="max-w-sm">
        <p className="text-earth-600 text-sm mb-5">This action cannot be undone. Some bookings may be non-refundable.</p>
        <div className="flex gap-3">
          <Button variant="secondary" onClick={() => setCancelTarget(null)} className="flex-1">Keep it</Button>
          <Button variant="danger" onClick={handleCancel} className="flex-1">Cancel booking</Button>
        </div>
      </Modal>

      {/* Review modal */}
      <Modal open={!!reviewTarget} onClose={() => setReviewTarget(null)} title="Leave a review">
        <div className="space-y-4">
          <div>
            <p className="label">Your rating</p>
            <StarRating value={review.rating} size={28} interactive onChange={(v) => setReview((r) => ({ ...r, rating: v }))} />
          </div>
          <div>
            <label className="label">Comment (optional)</label>
            <textarea rows={4} className="input-field resize-none" placeholder="Share your experience..."
              value={review.comment} onChange={(e) => setReview((r) => ({ ...r, comment: e.target.value }))} />
          </div>
          <Button onClick={handleReview} loading={reviewLoading} className="w-full">Submit review</Button>
        </div>
      </Modal>
    </div>
  );
}

function BookingCard({ booking, onCancel, onReview }) {
  const name = booking.service?.name || booking.service?.vehicleName || booking.service?.fullName || "Service";
  const canCancel = ["pending", "confirmed"].includes(booking.status);
  const canReview = booking.status === "completed" && !booking.review?.rating;

  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-4 mb-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="badge bg-earth-100 text-earth-600 capitalize">{booking.serviceType}</span>
            <Badge label={booking.status} />
          </div>
          <h3 className="font-semibold text-earth-900">{name}</h3>
        </div>
        <div className="text-right shrink-0">
          <p className="font-bold text-earth-900">NPR {booking.totalAmount?.toLocaleString()}</p>
          <Badge label={booking.payment?.status} />
        </div>
      </div>

      <div className="text-xs text-earth-400 mb-4 space-y-0.5">
        <p>Booked {new Date(booking.createdAt).toLocaleDateString("en-NP", { dateStyle: "medium" })}</p>
        {booking.details?.checkIn && (
          <p>🗓 Check-in: {new Date(booking.details.checkIn).toLocaleDateString()} → Check-out: {booking.details.checkOut ? new Date(booking.details.checkOut).toLocaleDateString() : "—"}</p>
        )}
        {booking.details?.travelDate && (
          <p>🚌 Travel: {new Date(booking.details.travelDate).toLocaleDateString()}
            {booking.details?.tripType === "round-trip" && booking.details?.returnDate
              ? ` · Return: ${new Date(booking.details.returnDate).toLocaleDateString()}` : ""}
            {booking.details?.numberOfSeats ? ` · ${booking.details.numberOfSeats} seat(s)` : ""}
            {booking.details?.tripType ? ` · ${booking.details.tripType}` : ""}
          </p>
        )}
        {booking.details?.startDate && (
          <p>📅 Start: {new Date(booking.details.startDate).toLocaleDateString()}</p>
        )}
      </div>

      {booking.partnerNote && (
        <div className="bg-peak-50 text-peak-800 text-xs rounded-lg px-3 py-2 mb-4">
          Partner note: {booking.partnerNote}
        </div>
      )}

      {booking.review?.rating && (
        <div className="flex items-center gap-2 text-xs text-earth-400 mb-3">
          <Star size={12} className="text-summit-500 fill-summit-500" />
          You rated {booking.review.rating}/5 — "{booking.review.comment}"
        </div>
      )}

      <div className="flex flex-col gap-2">
        {booking.payment?.status === "unpaid" && ["pending", "confirmed"].includes(booking.status) && (
          <EsewaPayButton bookingId={booking._id} amount={booking.totalAmount} />
        )}
        <div className="flex gap-2">
          {canCancel && <Button variant="secondary" size="sm" onClick={onCancel}>Cancel</Button>}
          {canReview && <Button variant="secondary" size="sm" onClick={onReview}><Star size={14} /> Review</Button>}
        </div>
      </div>
    </div>
  );
}
