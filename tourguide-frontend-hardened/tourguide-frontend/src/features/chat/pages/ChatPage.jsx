import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Send, MessageSquare, Search, Circle, Loader2, ArrowLeft } from "lucide-react";
import { chatAPI } from "../api/chatService";
import { useAuth } from "../../../context/AuthContext";
import { useSocket } from "../../../context/SocketContext";
import { Spinner, EmptyState } from "../../../components/ui/index";
import { newClientId } from "../../../lib/utils";
import toast from "react-hot-toast";


const toStr = (id) => (id?._id ? String(id._id) : String(id || ""));

const formatTime = (date) => {
  const d = new Date(date), now = new Date();
  if (d.toDateString() === now.toDateString())
    return d.toLocaleTimeString([], { hour:"2-digit", minute:"2-digit" });
  return d.toLocaleDateString([], { month:"short", day:"numeric" });
};

// FIX: compare as strings — MongoDB ObjectId !== JS string by reference
const getOther = (participants, myId) =>
  participants?.find(p => toStr(p) !== String(myId)) || participants?.[0];

const SERVICE_LABELS = {
  hotel:"🏨 Hotel", transport:"🚌 Transport",
  rental:"🔧 Rental", guide:"🧗 Guide", general:"💬 General",
};


export default function ChatPage() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const qc = useQueryClient();
  const { joinConversations } = useSocket();
  const myId = String(user?.id ?? user?._id ?? "");

  const { data: convosData, isLoading } = useQuery({
    queryKey: ["conversations"],
    queryFn: () => chatAPI.getConversations().then(r => r.data.data),
    refetchInterval: 30_000,
  });

  useEffect(() => {
    if (convosData?.length) joinConversations(convosData.map(c => c._id));
  }, [convosData, joinConversations]);

  useEffect(() => {
    if (!conversationId && convosData?.length)
      navigate(`/chat/${convosData[0]._id}`, { replace: true });
  }, [conversationId, convosData, navigate]);

  const [search, setSearch] = useState("");
  const filtered = (convosData || []).filter(c => {
    const other = getOther(c.participants, myId);
    return `${other?.firstName||""} ${other?.lastName||""}`
      .toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <h1 className="font-display text-2xl font-bold text-earth-900 mb-5">Messages</h1>
      <div className="flex h-[78vh] bg-white rounded-2xl border border-earth-100 shadow-sm overflow-hidden">

        {/* Sidebar */}
        <aside className="w-72 shrink-0 border-r border-earth-100 flex flex-col">
          <div className="p-3 border-b border-earth-50">
            <div className="flex items-center gap-2 bg-earth-50 rounded-xl px-3 py-2">
              <Search size={14} className="text-earth-400 shrink-0"/>
              <input value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Search conversations…"
                className="bg-transparent text-sm outline-none w-full text-earth-700 placeholder-earth-400"/>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {isLoading ? (
              <div className="flex justify-center py-10"><Spinner/></div>
            ) : filtered.length === 0 ? (
              <div className="text-center text-earth-400 text-sm py-10 px-4">
                <MessageSquare size={28} className="mx-auto mb-2 opacity-40"/>
                {search ? "No matches" : "No conversations yet"}
              </div>
            ) : filtered.map(c => (
              <ConvoItem key={c._id} convo={c} myId={myId}
                active={conversationId === c._id}
                onClick={() => navigate(`/chat/${c._id}`)}/>
            ))}
          </div>
        </aside>

        {/* Message panel */}
        {conversationId ? (
          <MessagePanel key={conversationId}
            conversationId={conversationId} myId={myId}
            convo={convosData?.find(c => c._id === conversationId)}
            onMessageSent={() => qc.invalidateQueries({ queryKey: ["conversations"] })}/>
        ) : (
          <div className="flex-1 flex items-center justify-center bg-earth-50/40">
            <EmptyState icon={MessageSquare} title="Select a conversation"
              description="Choose a conversation from the sidebar."/>
          </div>
        )}
      </div>
    </div>
  );
}


function ConvoItem({ convo, myId, active, onClick }) {
  const { onlineUsers, unreadMap } = useSocket();
  const other  = getOther(convo.participants, myId);
  const unread = unreadMap[convo._id] || 0;
  const isOnline = onlineUsers[toStr(other)];
  const initials = `${other?.firstName?.[0]||""}${other?.lastName?.[0]||""}`.toUpperCase();

  return (
    <button onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3.5 text-left border-b border-earth-50 transition-colors
        ${active ? "bg-peak-50 border-l-2 border-l-peak-500" : "hover:bg-earth-50"}`}>
      <div className="relative shrink-0">
        <div className="w-10 h-10 rounded-full bg-peak-100 flex items-center justify-center font-semibold text-peak-700 text-sm">
          {initials || "?"}
        </div>
        {isOnline && <Circle size={9} className="absolute bottom-0 right-0 text-green-500 fill-green-500"/>}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-0.5">
          <p className={`text-sm truncate ${active ? "font-semibold text-peak-800" : "font-medium text-earth-800"}`}>
            {other?.firstName} {other?.lastName}
          </p>
          <span className="text-xs text-earth-400 shrink-0 ml-1">{formatTime(convo.lastMessageAt)}</span>
        </div>
        <div className="flex items-center justify-between">
          <p className="text-xs text-earth-400 truncate">
            {convo.serviceType && convo.serviceType !== "general"
              ? <span className="text-peak-600 mr-1">{SERVICE_LABELS[convo.serviceType]}</span>
              : null}
            {convo.lastMessage || "No messages yet"}
          </p>
          {unread > 0 && (
            <span className="shrink-0 ml-1.5 min-w-[18px] h-[18px] bg-peak-600 text-white text-[10px] rounded-full flex items-center justify-center font-bold px-1">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}


function MessagePanel({ conversationId, myId, convo, onMessageSent }) {
  const [messages, setMessages]   = useState([]);
  const [loading,  setLoading]    = useState(true);
  const [text,     setText]       = useState("");
  const [sending,  setSending]    = useState(false);
  const bottomRef   = useRef(null);
  const textareaRef = useRef(null);
  const typingTimer = useRef(null);
  const navigate    = useNavigate();

  const { subscribeToConversation, sendSocketMessage, sendTyping, markRead, typingUsers } = useSocket();
  const other = convo ? getOther(convo.participants, myId) : null;

  
  useEffect(() => {
    setLoading(true); setMessages([]);
    chatAPI.getMessages(conversationId, { limit: 60 })
      .then(r => setMessages(r.data.data || []))
      .catch(() => toast.error("Could not load messages."))
      .finally(() => setLoading(false));
    markRead(conversationId);
  }, [conversationId, markRead]);

  // Live messages
  useEffect(() => {
    const unsub = subscribeToConversation(conversationId, (msg) => {
      setMessages(prev => prev.some(m => m._id === msg._id) ? prev : [...prev, msg]);
      markRead(conversationId);
    });
    return unsub;
  }, [conversationId, subscribeToConversation, markRead]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior:"smooth" }); }, [messages]);

  const handleSend = async () => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setText(""); textareaRef.current && (textareaRef.current.style.height = "auto");
    sendTyping(conversationId, false); clearTimeout(typingTimer.current);
    const clientId = newClientId(); // reused by the REST fallback => server dedups
    try {
      setSending(true);
      const msg = await sendSocketMessage(conversationId, trimmed, clientId);
      if (msg) setMessages(p => p.some(m => m._id === msg._id) ? p : [...p, msg]);
      onMessageSent?.();
    } catch {
      try {
        const { data } = await chatAPI.sendMessage(conversationId, { text: trimmed, clientId });
        setMessages(p => p.some(m => m._id === data.data._id) ? p : [...p, data.data]); onMessageSent?.();
      } catch { toast.error("Failed to send. Check your connection."); setText(trimmed); }
    } finally { setSending(false); }
  };

  const handleKeyDown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } };
  const handleInput   = (e) => {
    setText(e.target.value);
    e.target.style.height = "auto";
    e.target.style.height = `${Math.min(e.target.scrollHeight, 128)}px`;
    sendTyping(conversationId, true);
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => sendTyping(conversationId, false), 2000);
  };

  const isTyping = typingUsers[conversationId]?.size > 0;

  const grouped = messages.reduce((acc, msg) => {
    const key = new Date(msg.createdAt).toDateString();
    if (!acc[key]) acc[key] = [];
    acc[key].push(msg); return acc;
  }, {});

  return (
    <div className="flex-1 flex flex-col min-w-0">
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-earth-100 flex items-center gap-3 bg-white">
        <button onClick={() => navigate("/chat")} className="sm:hidden p-1.5 hover:bg-earth-100 rounded-lg">
          <ArrowLeft size={18} className="text-earth-500"/>
        </button>
        {other && (
          <>
            <div className="w-9 h-9 rounded-full bg-peak-100 flex items-center justify-center text-peak-700 text-sm font-semibold shrink-0">
              {other.firstName?.[0]}{other.lastName?.[0]}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-earth-900 text-sm">{other.firstName} {other.lastName}</p>
              <p className="text-xs text-earth-400 capitalize">
                {other.role?.replace("Partner"," Partner")}
                {convo?.serviceType && convo.serviceType !== "general"
                  ? ` · ${SERVICE_LABELS[convo.serviceType]}` : ""}
              </p>
            </div>
            <span className="flex items-center gap-1.5 text-xs text-green-600 bg-green-50 px-2 py-0.5 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-green-500 inline-block"/>Private
            </span>
          </>
        )}
      </div>

      {/* Messages */}
      {loading ? (
        <div className="flex-1 flex items-center justify-center"><Spinner size="lg"/></div>
      ) : (
        <div className="flex-1 overflow-y-auto px-5 py-4 bg-earth-50/20">
          {messages.length === 0 && (
            <div className="text-center text-earth-400 text-sm py-12">
              <MessageSquare size={32} className="mx-auto mb-2 opacity-30"/>
              No messages yet. Say hello!
            </div>
          )}
          {Object.entries(grouped).map(([date, msgs]) => (
            <div key={date}>
              <div className="flex items-center gap-3 my-5">
                <div className="flex-1 h-px bg-earth-200"/>
                <span className="text-xs text-earth-400 whitespace-nowrap">{date}</span>
                <div className="flex-1 h-px bg-earth-200"/>
              </div>
              {msgs.map(msg => (
                <MessageBubble key={msg._id} msg={msg}
                  isMe={toStr(msg.sender) === myId || toStr(msg.sender?._id) === myId}/>
              ))}
            </div>
          ))}
          {isTyping && (
            <div className="flex items-end gap-2 mb-2">
              <div className="bg-white border border-earth-100 rounded-2xl rounded-bl-none px-4 py-3 flex items-center gap-1.5 shadow-sm">
                {[0,1,2].map(i => (
                  <div key={i} className="w-2 h-2 bg-earth-400 rounded-full animate-bounce"
                    style={{ animationDelay:`${i*0.15}s`}}/>
                ))}
              </div>
            </div>
          )}
          <div ref={bottomRef}/>
        </div>
      )}

      {/* Input */}
      <div className="border-t border-earth-100 px-4 py-3 flex items-end gap-2 bg-white">
        <textarea ref={textareaRef} value={text} onChange={handleInput} onKeyDown={handleKeyDown}
          rows={1} placeholder="Type a message… (Enter to send, Shift+Enter for new line)"
          className="flex-1 resize-none bg-earth-50 border border-earth-200 rounded-xl px-4 py-2.5
                     text-sm text-earth-900 outline-none focus:ring-2 focus:ring-peak-300
                     focus:border-peak-400 transition-all placeholder-earth-400"
          style={{ minHeight:"40px", maxHeight:"128px" }}/>
        <button onClick={handleSend} disabled={!text.trim() || sending}
          className="w-10 h-10 bg-peak-600 hover:bg-peak-700 disabled:opacity-40
                     text-white rounded-xl flex items-center justify-center transition-colors shrink-0">
          {sending ? <Loader2 size={16} className="animate-spin"/> : <Send size={16}/>}
        </button>
      </div>
    </div>
  );
}


function MessageBubble({ msg, isMe }) {
  return (
    <div className={`flex items-end gap-2 mb-3 ${isMe ? "flex-row-reverse" : "flex-row"}`}>
      {!isMe && (
        <div className="w-7 h-7 rounded-full bg-peak-100 flex items-center justify-center text-xs font-semibold text-peak-700 shrink-0 mb-1">
          {msg.sender?.firstName?.[0] || "?"}
        </div>
      )}
      <div className={`flex flex-col gap-0.5 max-w-[68%] ${isMe ? "items-end" : "items-start"}`}>
        {!isMe && msg.sender?.firstName && (
          <span className="text-xs text-earth-400 px-1">{msg.sender.firstName}</span>
        )}
        <div className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed break-words whitespace-pre-wrap
          ${isMe
            ? "bg-peak-600 text-white rounded-br-none shadow-sm"
            : "bg-white border border-earth-100 text-earth-900 rounded-bl-none shadow-sm"}`}>
          {msg.text}
        </div>
        <span className="text-[10px] text-earth-400 px-1">{formatTime(msg.createdAt)}</span>
      </div>
    </div>
  );
}
