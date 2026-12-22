import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { KeyRound, Eye, EyeOff } from "lucide-react";
import api from "../../../lib/axios";
import { Button, Input } from "../../../components/ui/index";
import toast from "react-hot-toast";

export default function ResetPassword() {
  const navigate        = useNavigate();
  const [params]        = useSearchParams();
  const token           = params.get("token");
  const email           = params.get("email");
  const [password, setPassword] = useState("");
  const [confirm,  setConfirm]  = useState("");
  const [show,     setShow]     = useState(false);
  const [loading,  setLoading]  = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(password)) {
      return toast.error("Use 8+ characters with uppercase, lowercase, a number, and a symbol.");
    }
    if (password !== confirm) return toast.error("Passwords don't match.");
    if (!token || !email)    return toast.error("Invalid reset link.");
    try {
      setLoading(true);
      await api.post("/auth/reset-password", { email, token, password });
      toast.success("Password reset! You can now log in.");
      navigate("/login");
    } catch (err) {
      toast.error(err.response?.data?.message || "Reset failed. The link may have expired.");
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-earth-50 to-peak-50 p-6">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl p-10">
        <div className="w-14 h-14 bg-peak-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
          <KeyRound size={28} className="text-peak-600"/>
        </div>
        <h1 className="font-display text-2xl font-bold text-earth-900 mb-1 text-center">Set a new password</h1>
        <p className="text-earth-500 text-sm mb-7 text-center">Choose something strong — at least 8 characters.</p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Input label="New password" type={show ? "text" : "password"} placeholder="Min. 8 characters"
              value={password} onChange={e => setPassword(e.target.value)} required/>
            <button type="button" onClick={() => setShow(!show)}
              className="absolute right-3 top-9 text-earth-400 hover:text-earth-600">
              {show ? <EyeOff size={18}/> : <Eye size={18}/>}
            </button>
          </div>
          <Input label="Confirm password" type="password" placeholder="Repeat new password"
            value={confirm} onChange={e => setConfirm(e.target.value)} required/>
          <Button type="submit" loading={loading} className="w-full">Reset password</Button>
        </form>
        <Link to="/login" className="block text-center mt-5 text-sm text-earth-400 hover:text-earth-600">Back to login</Link>
      </div>
    </div>
  );
}
