import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { MessageSquare } from "lucide-react";
import { chatAPI } from "../api/chatService";
import { useAuth } from "../../../context/AuthContext";
import toast from "react-hot-toast";

export default function MessageButton({ recipientId, recipientName, serviceType, serviceId, className = "", size = "md" }) {
  const { user }   = useAuth();
  const navigate   = useNavigate();
  const [loading, setLoading] = useState(false);

  const handleClick = async (e) => {
    e?.stopPropagation();
    if (!user) { toast.error("Please log in to send a message."); navigate("/login"); return; }
    if (!recipientId) { toast.error("Cannot identify partner."); return; }
    if (String(user.id ?? user._id ?? "") === String(recipientId)) return;
    try {
      setLoading(true);
      const { data } = await chatAPI.startConversation({
        recipientId,
        serviceType: serviceType || "general",
        serviceId,
      });
      navigate(`/chat/${data.data._id}`);
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not open chat.");
    } finally { setLoading(false); }
  };

  const base = "flex items-center gap-2 font-medium border rounded-xl transition-colors disabled:opacity-50";
  const sizeClass = size === "lg"
    ? "px-5 py-2.5 text-sm"
    : size === "sm"
    ? "px-3 py-1.5 text-xs"
    : "px-4 py-2 text-sm";

  return (
    <button onClick={handleClick} disabled={loading}
      className={`${base} ${sizeClass} border-earth-200 bg-white hover:border-peak-400 hover:text-peak-700 text-earth-600 ${className}`}>
      <MessageSquare size={size === "lg" ? 16 : 14} />
      {loading ? "Opening…" : `Message ${recipientName || "partner"}`}
    </button>
  );
}
