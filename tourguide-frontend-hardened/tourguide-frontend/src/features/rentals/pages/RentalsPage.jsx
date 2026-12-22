import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Wrench, Package } from "lucide-react";
import { rentalAPI, bookingAPI } from "../../../lib/services";
import { Button, Badge, Spinner, EmptyState, Pagination, Modal, Input, Select } from "../../../components/ui/index";
import MessageButton from "../../chat/components/MessageButton";
import { useAuth } from "../../../context/AuthContext";
import { apiError } from "../../../lib/errors";
import toast from "react-hot-toast";

const CATEGORIES = ["camera","trekking-gear","bike","camping","climbing","clothing","other"];

export default function Rentals() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ category: "", page: 1 });
  const [booking, setBooking] = useState(null);
  const [form, setForm] = useState({ startDate: "", endDate: "", quantity: 1 });
  const [bookingLoading, setBookingLoading] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["rentals", filters],
    queryFn: () => rentalAPI.getAll(filters).then((r) => r.data),
  });

  const calcTotal = () => {
    if (!booking || !form.startDate || !form.endDate) return null;
    const days = Math.ceil((new Date(form.endDate) - new Date(form.startDate)) / 86400000);
    if (days < 1) return null;
    return booking.pricing.perDay * form.quantity * days + (booking.pricing.deposit || 0);
  };

  const handleBook = async () => {
    if (!user) { navigate("/login"); return; }
    if (!form.startDate || !form.endDate) { toast.error("Select rental dates."); return; }
    try {
      setBookingLoading(true);
      await bookingAPI.create({ serviceType: "rental", serviceId: booking._id, details: { startDate: form.startDate, endDate: form.endDate, quantity: parseInt(form.quantity) || 1 } });
      toast.success("Rental booked!");
      setBooking(null);
    } catch (err) {
      toast.error(apiError(err, "Booking failed."));
    } finally {
      setBookingLoading(false);
    }
  };

  const total = calcTotal();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <h1 className="section-title mb-2">Gear Rental</h1>
        <p className="text-earth-500">Cameras, trekking gear, bikes and more — rent locally.</p>
      </div>

      <div className="flex flex-wrap gap-3 mb-8 p-4 bg-white rounded-2xl border border-earth-100">
        <div className="flex flex-wrap gap-2">
          {[{ value: "", label: "All" }, ...CATEGORIES.map((c) => ({ value: c, label: c.replace("-", " ") }))].map((opt) => (
            <button key={opt.value}
              onClick={() => setFilters((f) => ({ ...f, category: opt.value, page: 1 }))}
              className={`px-4 py-1.5 rounded-full text-sm font-medium capitalize transition-colors ${filters.category === opt.value ? "bg-peak-600 text-white" : "bg-earth-100 text-earth-600 hover:bg-earth-200"}`}>
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20"><Spinner size="lg" /></div>
      ) : data?.data?.length === 0 ? (
        <EmptyState icon={Package} title="No rentals found" description="Try a different category." />
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {data?.data?.map((item) => (
              <div key={item._id} className="card overflow-hidden group">
                <div className="h-44 bg-earth-100 overflow-hidden">
                  {item.images?.[0]
                    ? <img src={item.images[0]} alt={item.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    : <div className="w-full h-full flex items-center justify-center text-4xl">🎒</div>}
                </div>
                <div className="p-4">
                  <Badge label={item.category.replace("-", " ")} className="mb-2 capitalize" />
                  <h3 className="font-semibold text-earth-900 mb-1">{item.name}</h3>
                  {item.brand && <p className="text-xs text-earth-400 mb-2">{item.brand}</p>}
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <span className="font-bold text-earth-900">NPR {item.pricing.perDay?.toLocaleString()}</span>
                      <span className="text-xs text-earth-400">/day</span>
                    </div>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${item.condition === "excellent" ? "bg-green-100 text-green-700" : item.condition === "good" ? "bg-blue-100 text-blue-700" : "bg-yellow-100 text-yellow-700"}`}>
                      {item.condition}
                    </span>
                  </div>
                  <Button onClick={() => setBooking(item)} className="w-full" size="sm"
                    disabled={item.availableStock === 0}>
                    {item.availableStock === 0 ? "Out of stock" : "Rent now"}
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <Pagination page={filters.page} pages={data?.pagination?.pages || 1}
            onChange={(p) => setFilters((f) => ({ ...f, page: p }))} />
        </>
      )}

      <Modal open={!!booking} onClose={() => setBooking(null)} title={`Rent — ${booking?.name}`} maxWidth="max-w-md">
        {booking && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Input label="Start date" type="date" value={form.startDate}
                min={new Date().toISOString().split("T")[0]}
                onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} />
              <Input label="End date" type="date" value={form.endDate} min={form.startDate}
                onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} />
            </div>
            <Input label={`Quantity (max ${booking.availableStock})`} type="number" min="1"
              max={booking.availableStock} value={form.quantity}
              onChange={(e) => setForm((f) => ({ ...f, quantity: parseInt(e.target.value) || 1 }))} />
            {total !== null && (
              <div className="bg-peak-50 rounded-xl p-4 text-sm">
                <div className="flex justify-between mb-1 text-earth-600">
                  <span>Rental</span>
                  <span>NPR {(booking.pricing.perDay * form.quantity * Math.ceil((new Date(form.endDate) - new Date(form.startDate)) / 86400000)).toLocaleString()}</span>
                </div>
                {booking.pricing.deposit > 0 && (
                  <div className="flex justify-between mb-1 text-earth-600">
                    <span>Deposit (refundable)</span><span>NPR {booking.pricing.deposit.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-earth-900 border-t border-earth-100 pt-2 mt-2">
                  <span>Total</span><span>NPR {total.toLocaleString()}</span>
                </div>
              </div>
            )}
            <Button onClick={handleBook} loading={bookingLoading} className="w-full">Confirm rental</Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
