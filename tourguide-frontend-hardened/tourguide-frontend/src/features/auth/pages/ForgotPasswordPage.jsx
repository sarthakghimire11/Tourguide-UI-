import { useState } from "react";
import { Link } from "react-router-dom";
import { Mail, Mountain, ArrowLeft } from "lucide-react";
import api from "../../../lib/axios";
import { Button, Input } from "../../../components/ui/index";
import toast from "react-hot-toast";

export default function ForgotPassword() {
  const [email, setEmail]     = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent]       = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email) return toast.error("Enter your email.");
    try {
      setLoading(true);
      await api.post("/auth/forgot-password", { email });
      setSent(true);
    } catch { toast.error("Something went wrong. Try again."); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-earth-50 to-peak-50 p-6">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl p-10">
        <div className="flex items-center gap-2.5 font-display font-bold text-xl text-earth-900 mb-8">
          <div className="w-8 h-8 bg-gradient-to-br from-peak-500 to-peak-700 rounded-lg flex items-center justify-center">
            <Mountain size={16} className="text-white"/>
          </div>
          TourGuide<span className="text-peak-600">UI</span>
        </div>

        {sent ? (
          <div className="text-center">
            <div className="w-16 h-16 bg-green-100 rounded-2xl flex items-center justify-center mx-auto mb-5">
              <Mail size={32} className="text-green-600"/>
            </div>
            <h2 className="font-display text-2xl font-bold text-earth-900 mb-2">Check your inbox</h2>
            <p className="text-earth-500 text-sm mb-6">
              We've sent a password reset link to <strong>{email}</strong>. Check your spam folder if it doesn't arrive within a minute.
            </p>
            <Link to="/login" className="text-peak-600 text-sm font-medium hover:underline flex items-center gap-1 justify-center">
              <ArrowLeft size={14}/> Back to login
            </Link>
          </div>
        ) : (
          <>
            <h1 className="font-display text-2xl font-bold text-earth-900 mb-2">Forgot your password?</h1>
            <p className="text-earth-500 text-sm mb-7">Enter your email and we'll send you a reset link.</p>
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input label="Email address" type="email" placeholder="you@example.com"
                value={email} onChange={e => setEmail(e.target.value)} required/>
              <Button type="submit" loading={loading} className="w-full">Send reset link</Button>
            </form>
            <Link to="/login" className="mt-6 flex items-center gap-1 text-sm text-earth-400 hover:text-earth-600 justify-center">
              <ArrowLeft size={14}/> Back to login
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
