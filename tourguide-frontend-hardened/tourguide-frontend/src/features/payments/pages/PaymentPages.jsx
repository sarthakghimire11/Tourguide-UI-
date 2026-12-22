import { useSearchParams, Link } from "react-router-dom";
import { CheckCircle, XCircle, ArrowRight, Home } from "lucide-react";

export function PaymentSuccess() {
  const [params] = useSearchParams();
  const bookingId = params.get("bookingId");

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 to-earth-50 p-6">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl p-10 text-center">
        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <CheckCircle size={44} className="text-green-600" />
        </div>
        <h1 className="font-display text-2xl font-bold text-earth-900 mb-2">Payment Successful!</h1>
        <p className="text-earth-500 text-sm mb-8">
          Your booking is confirmed. A confirmation email has been sent to your inbox.
        </p>
        {bookingId && (
          <div className="bg-earth-50 rounded-xl p-4 mb-6 text-left">
            <p className="text-xs text-earth-400 mb-1">Booking ID</p>
            <p className="font-mono text-sm text-earth-700 break-all">{bookingId}</p>
          </div>
        )}
        <div className="flex flex-col gap-3">
          <Link to="/bookings"
            className="btn-primary w-full flex items-center justify-center gap-2">
            View my bookings <ArrowRight size={16} />
          </Link>
          <Link to="/" className="btn-secondary w-full flex items-center justify-center gap-2">
            <Home size={16} /> Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}

export function PaymentFailure() {
  const [params] = useSearchParams();
  const reason = params.get("reason") || "unknown";

  const reasons = {
    user_cancelled:      "You cancelled the payment.",
    invalid_signature:   "Payment verification failed. Please contact support.",
    not_complete:        "Payment was not completed by eSewa.",
    missing_data:        "Payment response was incomplete.",
    booking_not_found:   "The booking could not be located.",
    booking_cancelled:   "This booking was cancelled before payment could be confirmed.",
    amount_mismatch:     "The payment amount could not be verified.",
    server_error:        "A server error occurred. Your card was not charged.",
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-red-50 to-earth-50 p-6">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl p-10 text-center">
        <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <XCircle size={44} className="text-red-500" />
        </div>
        <h1 className="font-display text-2xl font-bold text-earth-900 mb-2">Payment Failed</h1>
        <p className="text-earth-500 text-sm mb-6">
          {reasons[reason] || "Something went wrong during payment."}
        </p>
        <div className="bg-red-50 border border-red-100 rounded-xl p-4 mb-8 text-sm text-red-700">
          Your booking is saved in <strong>pending</strong> state — you can retry payment from My Bookings.
        </div>
        <div className="flex flex-col gap-3">
          <Link to="/bookings" className="btn-primary w-full flex items-center justify-center gap-2">
            Go to My Bookings <ArrowRight size={16} />
          </Link>
          <Link to="/" className="btn-secondary w-full flex items-center justify-center gap-2">
            <Home size={16} /> Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
