import { useState, useRef, useEffect } from "react";
import api from "../../../lib/axios";
import toast from "react-hot-toast";

export default function EsewaPayButton({ bookingId, amount, disabled }) {
  const [loading, setLoading] = useState(false);
  const [payData, setPayData] = useState(null);
  const formRef = useRef(null);

  useEffect(() => {
    if (payData && formRef.current) formRef.current.submit();
  }, [payData]);

  const handlePay = async () => {
    if (loading || disabled) return;
    try {
      setLoading(true);
      const { data } = await api.post("/payment/initiate", { bookingId });
      setPayData(data.data);
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not initiate payment.");
      setLoading(false);
    }
  };

  return (
    <>
      <button onClick={handlePay} disabled={disabled || loading}
        className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700
                   disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold
                   py-3 px-6 rounded-xl transition-colors text-sm">
        {loading ? (
          <><span className="animate-spin mr-2">⏳</span>Redirecting to eSewa…</>
        ) : (
          <>💚 Pay NPR {amount?.toLocaleString()} via eSewa</>
        )}
      </button>
      {payData && (
        <form ref={formRef} action={payData.esewaUrl} method="POST" style={{display:"none"}}>
          {Object.entries(payData.fields).map(([k,v]) => (
            <input key={k} type="hidden" name={k} value={String(v)}/>
          ))}
        </form>
      )}
    </>
  );
}
