import { Modal } from "../../../../components/ui";
import { Badge } from "../../../../components/ui";

export default function BookingDetailsModal({ booking, onClose }) {
  if (!booking) return null;
  return (
    <Modal open title="Booking Details" onClose={onClose} maxWidth="max-w-lg">
      <div className="space-y-3 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-earth-400">Status</span>
          <Badge label={booking.status}/>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-earth-400">Customer</span>
          <span className="font-medium">{booking.user?.firstName} {booking.user?.lastName}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-earth-400">Service</span>
          <span>{booking.service?.name || booking.service?.vehicleName || "—"}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-earth-400">Amount</span>
          <span className="font-bold">NPR {booking.totalAmount?.toLocaleString()}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-earth-400">Payment</span>
          <Badge label={booking.payment?.status || "unpaid"}/>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-earth-400">Date</span>
          <span>{new Date(booking.createdAt).toLocaleDateString()}</span>
        </div>
      </div>
    </Modal>
  );
}
