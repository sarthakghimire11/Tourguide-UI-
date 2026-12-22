import { useState, useRef, useEffect } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { MailCheck, RefreshCw } from "lucide-react";
import { authAPI } from "../../../lib/services";
import { apiError, retryAfterSeconds } from "../../../lib/errors";
import { Button, Input } from "../../../components/ui/index";
import toast from "react-hot-toast";

export default function VerifyOTP() {
  const navigate  = useNavigate();
  const [params]  = useSearchParams();
  const emailFromUrl = params.get("email") || "";
  const [manualEmail, setManualEmail] = useState(emailFromUrl);
  const email = (emailFromUrl || manualEmail).trim().toLowerCase();
  const [otp, setOtp]             = useState(["","","","","",""]);
  const [loading, setLoading]     = useState(false);
  const [resending, setResending] = useState(false);
  const [countdown, setCountdown] = useState(emailFromUrl ? 60 : 0);
  const inputs = useRef([]);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setInterval(() => setCountdown(c => c - 1), 1000);
    return () => clearInterval(t);
  }, [countdown]);

  const handleChange = (i, val) => {
    if (!/^\d*$/.test(val)) return;
    const next = [...otp]; next[i] = val.slice(-1); setOtp(next);
    if (val && i < 5) inputs.current[i + 1]?.focus();
  };
  const handleKeyDown = (i, e) => {
    if (e.key === "Backspace" && !otp[i] && i > 0) inputs.current[i - 1]?.focus();
  };
  const handlePaste = (e) => {
    const p = e.clipboardData.getData("text").replace(/\D/g,"").slice(0,6);
    if (p.length === 6) { setOtp(p.split("")); inputs.current[5]?.focus(); }
    e.preventDefault();
  };

  const handleVerify = async () => {
    const code = otp.join("");
    if (!email) { toast.error("Enter the email address you signed up with."); return; }
    if (code.length < 6) { toast.error("Enter all 6 digits."); return; }
    try {
      setLoading(true);
      await authAPI.verifyOTP({ email, otp: code });
      toast.success("Email verified! Please log in.");
      navigate("/login", { state: { email } });
    } catch (err) {
      const wait = retryAfterSeconds(err);
      if (err.response?.status === 429 && wait) setCountdown(wait);
      toast.error(apiError(err, "Invalid OTP."));
    } finally { setLoading(false); }
  };

  const handleResend = async () => {
    if (!email) { toast.error("Enter the email address you signed up with."); return; }
    try {
      setResending(true);
      await authAPI.resendOTP(email);
      toast.success("New OTP sent!");
      setCountdown(60); setOtp(["","","","","",""]); inputs.current[0]?.focus();
    } catch (err) {
      const wait = retryAfterSeconds(err);
      if (err.response?.status === 429 && wait) setCountdown(wait);
      toast.error(apiError(err, "Could not resend OTP."));
    } finally { setResending(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-earth-50 to-peak-50 p-6">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl p-10 text-center">
        <div className="w-16 h-16 bg-peak-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
          <MailCheck size={32} className="text-peak-600" />
        </div>
        <h1 className="font-display text-2xl font-bold text-earth-900 mb-2">Check your email</h1>
        <p className="text-earth-500 text-sm mb-2">
          {emailFromUrl ? "We sent a 6-digit code to" : "Enter your email, then request a 6-digit code."}
        </p>
        {emailFromUrl ? (
          <p className="font-semibold text-earth-800 mb-8">{email}</p>
        ) : (
          <div className="mb-6 text-left">
            <Input label="Email address" type="email" value={manualEmail}
              onChange={(event) => setManualEmail(event.target.value)} placeholder="you@example.com" />
          </div>
        )}

        <div className="flex gap-3 justify-center mb-8" onPaste={handlePaste}>
          {otp.map((digit, i) => (
            <input key={i} ref={el => (inputs.current[i] = el)} value={digit}
              onChange={e => handleChange(i, e.target.value)} onKeyDown={e => handleKeyDown(i, e)}
              className="w-12 h-14 text-center text-2xl font-bold border-2 rounded-xl outline-none transition-all duration-200 border-earth-200 focus:border-peak-500 focus:ring-2 focus:ring-peak-200 text-earth-900"
              maxLength={1} inputMode="numeric" />
          ))}
        </div>

        <Button onClick={handleVerify} loading={loading} className="w-full mb-4" size="lg">
          Verify &amp; continue
        </Button>

        <div className="text-sm text-earth-500">
          {countdown > 0
            ? <p>Resend code in <span className="font-semibold text-earth-700">{countdown}s</span></p>
            : <button onClick={handleResend} disabled={resending}
                className="flex items-center gap-1.5 mx-auto text-peak-600 font-medium hover:underline disabled:opacity-50">
                <RefreshCw size={14} className={resending ? "animate-spin" : ""} /> Resend code
              </button>
          }
        </div>
        <Link to="/login" className="block mt-6 text-sm text-earth-400 hover:text-earth-600">← Back to login</Link>
      </div>
    </div>
  );
}
