import { forwardRef } from "react";
import { Star, X, ArrowRight } from "lucide-react";


export const Button = forwardRef(({ variant = "primary", size = "md", className = "", loading, children, ...props }, ref) => {
  const base = "inline-flex items-center justify-center gap-2 font-semibold rounded-lg transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed";
  const variants = {
    primary: "bg-peak-600 hover:bg-peak-700 text-white focus:ring-peak-500",
    secondary: "bg-white border border-earth-200 hover:border-peak-400 text-earth-700 focus:ring-peak-500",
    danger: "bg-red-600 hover:bg-red-700 text-white focus:ring-red-500",
    ghost: "text-earth-600 hover:text-peak-600 hover:bg-peak-50 focus:ring-peak-500",
    summit: "bg-summit-500 hover:bg-summit-600 text-earth-900 font-bold focus:ring-summit-400",
  };
  const sizes = { sm: "px-3 py-1.5 text-sm", md: "px-5 py-2.5", lg: "px-7 py-3.5 text-lg" };
  return (
    <button ref={ref} className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} disabled={loading || props.disabled} {...props}>
      {loading && <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />}
      {children}
    </button>
  );
});
Button.displayName = "Button";

export const Input = forwardRef(({ label, error, className = "", ...props }, ref) => (
  <div className="w-full">
    {label && <label className="label">{label}</label>}
    <input ref={ref} className={`input-field ${error ? "border-red-400 focus:ring-red-400" : ""} ${className}`} {...props} />
    {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
  </div>
));
Input.displayName = "Input";

export const Select = forwardRef(({ label, error, children, className = "", ...props }, ref) => (
  <div className="w-full">
    {label && <label className="label">{label}</label>}
    <select ref={ref} className={`input-field ${error ? "border-red-400" : ""} ${className}`} {...props}>
      {children}
    </select>
    {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
  </div>
));
Select.displayName = "Select";

export const Textarea = forwardRef(({ label, error, className = "", rows = 4, ...props }, ref) => (
  <div className="w-full">
    {label && <label className="label">{label}</label>}
    <textarea ref={ref} rows={rows} className={`input-field resize-none ${error ? "border-red-400" : ""} ${className}`} {...props} />
    {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
  </div>
));
Textarea.displayName = "Textarea";

const badgeColors = {
  pending: "bg-yellow-100 text-yellow-800",
  confirmed: "bg-green-100 text-green-800",
  cancelled: "bg-red-100 text-red-800",
  completed: "bg-blue-100 text-blue-800",
  approved: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
  available: "bg-green-100 text-green-800",
  unavailable: "bg-red-100 text-red-800",
  default: "bg-earth-100 text-earth-700",
};
export const Badge = ({ label, color }) => (
  <span className={`badge ${badgeColors[color || label?.toLowerCase()] || badgeColors.default}`}>
    {label}
  </span>
);

export const ViaStops = ({ stops, size = "sm" }) => {
  if (!stops?.length) return null;
  const pillClass = size === "md" ? "text-sm px-3 py-1" : "text-xs px-2 py-0.5";
  return (
    <div className="flex items-center flex-wrap gap-1">
      {stops.map((stop, i) => (
        <span key={`${stop}-${i}`} className="flex items-center gap-1">
          <span className={`bg-earth-100 text-earth-600 rounded-full font-medium whitespace-nowrap ${pillClass}`}>
            {stop}
          </span>
          {i < stops.length - 1 && <ArrowRight size={12} className="text-earth-300 shrink-0" />}
        </span>
      ))}
    </div>
  );
};

export const Spinner = ({ size = "md" }) => {
  const sz = { sm: "w-5 h-5 border-2", md: "w-8 h-8 border-3", lg: "w-12 h-12 border-4" };
  return <div className={`${sz[size]} border-peak-200 border-t-peak-600 rounded-full animate-spin`} />;
};

export const PageLoader = () => (
  <div className="flex items-center justify-center min-h-[40vh]">
    <Spinner size="lg" />
  </div>
);

export const StarRating = ({ value = 0, max = 5, size = 16, interactive = false, onChange }) => (
  <div className="flex gap-0.5">
    {Array.from({ length: max }).map((_, i) => (
      <Star
        key={i}
        size={size}
        onClick={() => interactive && onChange?.(i + 1)}
        className={`${i < Math.round(value) ? "text-summit-500 fill-summit-500" : "text-earth-200 fill-earth-200"} ${interactive ? "cursor-pointer hover:text-summit-400" : ""}`}
      />
    ))}
  </div>
);

export const Modal = ({ open, onClose, title, children, maxWidth = "max-w-lg" }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative bg-white rounded-2xl shadow-xl w-full ${maxWidth} max-h-[90vh] overflow-y-auto z-10`}>
        <div className="flex items-center justify-between p-6 border-b border-earth-100">
          <h2 className="font-display text-xl font-bold text-earth-900">{title}</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-earth-100 transition-colors">
            <X size={20} className="text-earth-500" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
};

export const EmptyState = ({ icon: Icon, title, description, action }) => (
  <div className="text-center py-16 px-4">
    {Icon && <div className="inline-flex items-center justify-center w-16 h-16 bg-earth-100 rounded-2xl mb-4"><Icon size={32} className="text-earth-400" /></div>}
    <h3 className="font-display text-xl font-semibold text-earth-700 mb-2">{title}</h3>
    {description && <p className="text-earth-500 mb-6 max-w-sm mx-auto">{description}</p>}
    {action}
  </div>
);

export const Card = ({ className = "", children, ...props }) => (
  <div className={`card ${className}`} {...props}>{children}</div>
);

export const Pagination = ({ page, pages, onChange }) => {
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-center gap-2 mt-8">
      <Button variant="secondary" size="sm" onClick={() => onChange(page - 1)} disabled={page === 1}>Prev</Button>
      {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
        <button key={p} onClick={() => onChange(p)}
          className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${p === page ? "bg-peak-600 text-white" : "text-earth-600 hover:bg-earth-100"}`}>
          {p}
        </button>
      ))}
      <Button variant="secondary" size="sm" onClick={() => onChange(page + 1)} disabled={page === pages}>Next</Button>
    </div>
  );
};
