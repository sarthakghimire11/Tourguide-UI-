import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { Mountain, Upload, Eye, EyeOff } from "lucide-react";
import { authAPI } from "../../../lib/services";
import { Button, Input, Select } from "../../../components/ui/index";
import { apiError } from "../../../lib/errors";
import toast from "react-hot-toast";

const PROFESSIONAL_ROLES = ["hotelPartner","transportPartner","rentalPartner","guidePartner"];
const ROLE_LABELS = {
  user: "Tourist / Traveler",
  hotelPartner: "Hotel Partner",
  transportPartner: "Transport Partner",
  rentalPartner: "Rental Partner",
  guidePartner: "Guide Partner",
};

export default function Signup() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [files, setFiles] = useState({ citizenshipDoc: null, officeImage: null, businessRegImage: null });
  const { register, handleSubmit, watch, formState: { errors } } = useForm({ defaultValues: { role: "user" } });
  const role  = watch("role");
  const isPro = PROFESSIONAL_ROLES.includes(role);
  const setFile = (key, e) => setFiles(p => ({ ...p, [key]: e.target.files[0] }));

  const onSubmit = async (values) => {
    if (isPro && (!files.citizenshipDoc || !files.officeImage || !files.businessRegImage)) {
      toast.error("All three documents are required for professional signup."); return;
    }
    const fd = new FormData();
    Object.entries(values).forEach(([k, v]) => fd.append(k, v));
    if (isPro) {
      fd.append("citizenshipDoc", files.citizenshipDoc);
      fd.append("officeImage",    files.officeImage);
      fd.append("businessRegImage", files.businessRegImage);
    }
    try {
      setLoading(true);
      await authAPI.signup(fd);
      toast.success("Account created! Check your email for the OTP.");
      navigate(`/verify-otp?email=${encodeURIComponent(values.email)}`);
    } catch (err) {
      toast.error(apiError(err, "Signup failed."));
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex">
      <div className="hidden lg:flex lg:w-2/5 bg-gradient-to-br from-peak-900 via-peak-700 to-peak-500 p-12 flex-col justify-between relative overflow-hidden">
        <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800')] bg-cover bg-center opacity-20" />
        <div className="relative z-10">
          <div className="flex items-center gap-2.5 font-display font-bold text-2xl text-white mb-2">
            <div className="w-9 h-9 bg-white/20 rounded-lg flex items-center justify-center"><Mountain size={20} className="text-white" /></div>
            TourGuideUI
          </div>
          <p className="text-peak-200 text-sm">Nepal's adventure & trekking hub</p>
        </div>
        <div className="relative z-10">
          <blockquote className="font-display text-2xl font-semibold text-white leading-snug mb-4">"The mountains are calling and I must go."</blockquote>
          <p className="text-peak-200 text-sm">— John Muir</p>
        </div>
      </div>

      <div className="flex-1 flex items-start justify-center p-6 lg:p-12 overflow-y-auto">
        <div className="w-full max-w-xl py-6">
          <h1 className="font-display text-3xl font-bold text-earth-900 mb-1">Create your account</h1>
          <p className="text-earth-500 text-sm mb-8">Already have one? <Link to="/login" className="text-peak-600 font-medium hover:underline">Log in</Link></p>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <Input label="First name" placeholder="Sarthak" error={errors.firstName?.message} {...register("firstName", { required: "Required" })} />
              <Input label="Last name" placeholder="Ghimire" error={errors.lastName?.message} {...register("lastName", { required: "Required" })} />
            </div>
            <Input label="Email" type="email" placeholder="you@example.com" error={errors.email?.message}
              {...register("email", { required: "Required", pattern: { value: /^\S+@\S+\.\S+$/, message: "Invalid email" } })} />
            <div className="relative">
              <Input label="Password" type={showPass ? "text" : "password"} placeholder="Min. 8 characters" error={errors.password?.message}
                {...register("password", { required: "Required", minLength: { value: 8, message: "Min. 8 characters" } })} />
              <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-9 text-earth-400 hover:text-earth-600">
                {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <Input label="Confirm password" type="password" placeholder="Repeat your password" error={errors.confirmPassword?.message}
              {...register("confirmPassword", { required: "Required", validate: v => v === watch("password") || "Passwords don't match" })} />
            <Select label="Sign up as" {...register("role")}>
              {Object.entries(ROLE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>

            {isPro && (
              <div className="bg-peak-50 border border-peak-100 rounded-xl p-5 space-y-4">
                <p className="text-sm font-semibold text-peak-800">Professional verification documents</p>
                <p className="text-xs text-earth-500">Your account will be reviewed by our team before activation.</p>
                <Input label="PAN Number" placeholder="e.g. 123456789" error={errors.panNumber?.message}
                  {...register("panNumber", { required: isPro ? "Required for professionals" : false })} />
                {[{ key: "citizenshipDoc", label: "Citizenship document (front)" },
                  { key: "officeImage", label: "Office / premises photo" },
                  { key: "businessRegImage", label: "Business registration certificate" }]
                  .map(({ key, label }) => (
                  <div key={key}>
                    <label className="label">{label}</label>
                    <label className={`flex items-center gap-3 border-2 border-dashed rounded-lg px-4 py-3 cursor-pointer transition-colors ${files[key] ? "border-forest-500 bg-forest-50" : "border-earth-200 hover:border-peak-400"}`}>
                      <Upload size={18} className={files[key] ? "text-forest-600" : "text-earth-400"} />
                      <span className={`text-sm ${files[key] ? "text-forest-700 font-medium" : "text-earth-500"}`}>
                        {files[key] ? files[key].name : "Choose file (JPG, PNG, PDF)"}
                      </span>
                      <input type="file" className="hidden" accept=".jpg,.jpeg,.png,.pdf" onChange={e => setFile(key, e)} />
                    </label>
                  </div>
                ))}
              </div>
            )}
            <Button type="submit" className="w-full" loading={loading} size="lg">Create account</Button>
          </form>
        </div>
      </div>
    </div>
  );
}
