import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useForm } from "react-hook-form";
import { Mountain, Eye, EyeOff } from "lucide-react";
import { useAuth } from "../../../context/AuthContext";
import { Button, Input } from "../../../components/ui/index";
import toast from "react-hot-toast";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm({ defaultValues: { email: location.state?.email || "" } });

  const onSubmit = async (values) => {
    try {
      setLoading(true);
      const user = await login(values);
      toast.success(`Welcome back, ${user.firstName}!`);
      const redirectTo = location.state?.from?.pathname;
      if (redirectTo) { navigate(redirectTo, { replace: true }); return; }
      if (user.role === "admin") navigate("/admin", { replace: true });
      else if (user.role !== "user") navigate("/professional", { replace: true });
      else navigate("/", { replace: true });
    } catch (err) {
      const msg = err.response?.data?.message || "Login failed.";
      if (err.response?.data?.code === "EMAIL_NOT_VERIFIED") {
        toast.error("Please verify your email first.");
        navigate(`/verify-otp?email=${encodeURIComponent(values.email)}`);
      } else {
        toast.error(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      <div className="hidden lg:flex lg:w-2/5 bg-gradient-to-br from-earth-900 via-earth-700 to-peak-800 p-12 flex-col justify-between relative overflow-hidden">
        <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=800')] bg-cover bg-center opacity-20" />
        <div className="relative z-10 flex items-center gap-2.5 font-display font-bold text-2xl text-white">
          <div className="w-9 h-9 bg-white/20 rounded-lg flex items-center justify-center">
            <Mountain size={20} className="text-white" />
          </div>
          TourGuideUI
        </div>
        <div className="relative z-10">
          <p className="font-display text-3xl font-bold text-white leading-snug mb-4">Every summit begins with a single step.</p>
          <p className="text-earth-300 text-sm">Plan your next Himalayan adventure with local experts who know every trail.</p>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md">
          <h1 className="font-display text-3xl font-bold text-earth-900 mb-1">Welcome back</h1>
          <p className="text-earth-500 text-sm mb-8">
            New here? <Link to="/signup" className="text-peak-600 font-medium hover:underline">Create an account</Link>
          </p>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <Input label="Email" type="email" placeholder="you@example.com" error={errors.email?.message}
              {...register("email", { required: "Required" })} />

            <div className="relative">
              <Input label="Password" type={showPass ? "text" : "password"} placeholder="Your password"
                error={errors.password?.message}
                {...register("password", { required: "Required" })} />
              <button type="button" onClick={() => setShowPass(!showPass)}
                className="absolute right-3 top-9 text-earth-400 hover:text-earth-600">
                {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            <div className="flex justify-end -mt-1 mb-1">
              <Link to="/forgot-password" className="text-xs text-peak-600 hover:underline">Forgot password?</Link>
            </div>
            <Button type="submit" className="w-full" loading={loading} size="lg">Log in</Button>
          </form>

          <p className="mt-6 text-center text-sm text-earth-500">
            Didn't get the OTP?{" "}
            <Link to="/verify-otp" className="text-peak-600 font-medium hover:underline">Verify email</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
