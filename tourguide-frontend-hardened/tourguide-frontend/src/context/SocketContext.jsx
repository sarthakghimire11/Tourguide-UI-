import { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";
import { refreshAccessToken } from "../lib/axios";

const SocketContext = createContext(null);

const toStr = (id) => (id?._id ? String(id._id) : String(id || ""));

export const SocketProvider = ({ children }) => {
  const { user }  = useAuth();
  const socketRef = useRef(null);

  // useState so consumers re-render when socket connects/disconnects
  const [socket,      setSocket]      = useState(null);
  const [onlineUsers, setOnlineUsers] = useState({});
  const [typingUsers, setTypingUsers] = useState({});
  const [unreadMap,   setUnreadMap]   = useState({});

  const messageHandlers = useRef(new Map());
  // Rooms the pages asked for — replayed after every (re)connect.
  const conversationIds = useRef([]);
  const itineraryRooms  = useRef(new Set());
  const regionRooms     = useRef(new Set());
  const authRetries     = useRef(0);

  const userId = user ? String(user.id ?? user._id ?? "") : "";

  useEffect(() => {
    if (!userId) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      setSocket(null);
      setOnlineUsers({});
      return;
    }
    if (!localStorage.getItem("accessToken")) return;

    const socketUrl =
      import.meta.env.VITE_SOCKET_URL ||
      (import.meta.env.DEV ? "http://localhost:5000" : window.location.origin);

    const s = io(socketUrl, {
      // Callback form: evaluated on EVERY (re)connect attempt, so a token that
      // was refreshed since the first connection is always the one sent.
      auth: (cb) => cb({ token: localStorage.getItem("accessToken") }),
      transports: ["polling", "websocket"],
      upgrade: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 15000,
      withCredentials: true,
    });
    socketRef.current = s;
    setSocket(s);

    // Refresh the access token, then try to connect again (bounded retries).
    const reauthenticate = async () => {
      if (authRetries.current >= 3) return;
      authRetries.current += 1;
      try {
        await refreshAccessToken();
        s.connect();
      } catch { /* refresh failed: axios interceptor / next API call sends the user to /login */ }
    };

    s.on("connect", () => {
      authRetries.current = 0;
      setSocket(s);
      // Server auto-joins authorised conversations; replay page-level rooms.
      if (conversationIds.current.length) s.emit("conversations:join", conversationIds.current);
      itineraryRooms.current.forEach((id) => s.emit("itinerary:join", id));
      regionRooms.current.forEach((r) => s.emit("region:join", r));
    });
    s.on("disconnect", (reason) => {
      setSocket(null);
      // Server-initiated disconnects are not retried by socket.io itself.
      if (reason === "io server disconnect") reauthenticate();
    });
    s.on("connect_error", (e) => {
      console.warn("[Socket]", e.message);
      if (e.message === "Invalid token" || e.message === "Authentication required") reauthenticate();
    });
    s.on("auth:expired", () => { reauthenticate(); });

    s.on("presence:snapshot", (snapshot) => setOnlineUsers((p) => ({ ...p, ...snapshot })));
    s.on("user:online", ({ userId: uid, online }) =>
      setOnlineUsers(p => ({ ...p, [uid]: online }))
    );

    s.on("message:new", (msg) => {
      const cid = toStr(msg.conversation);
      const h   = messageHandlers.current.get(cid);
      if (h) h(msg);
      else setUnreadMap(p => ({ ...p, [cid]: (p[cid] || 0) + 1 }));
    });

    s.on("unread:increment", ({ conversationId }) => {
      if (!messageHandlers.current.has(conversationId))
        setUnreadMap(p => ({ ...p, [conversationId]: (p[conversationId] || 0) + 1 }));
    });

    s.on("typing:start", ({ conversationId, userId: uid }) =>
      setTypingUsers(p => {
        const set = new Set(p[conversationId] || []); set.add(uid);
        return { ...p, [conversationId]: set };
      })
    );
    s.on("typing:stop", ({ conversationId, userId: uid }) =>
      setTypingUsers(p => {
        const set = new Set(p[conversationId] || []); set.delete(uid);
        return { ...p, [conversationId]: set };
      })
    );

    return () => { s.removeAllListeners(); s.disconnect(); socketRef.current = null; setSocket(null); };
  }, [userId]);

  const joinConversations = useCallback((ids) => {
    conversationIds.current = Array.isArray(ids) ? ids : [];
    socketRef.current?.emit("conversations:join", conversationIds.current);
  }, []);

  const subscribeToConversation = useCallback((cid, handler) => {
    messageHandlers.current.set(cid, handler);
    setUnreadMap(p => ({ ...p, [cid]: 0 }));
    return () => messageHandlers.current.delete(cid);
  }, []);

  // clientId makes the send idempotent: the server dedups on it, so a REST
  // fallback after a lost ack can reuse the same id without double-posting.
  const sendSocketMessage = useCallback((conversationId, text, clientId) =>
    new Promise((resolve, reject) => {
      if (!socketRef.current?.connected) return reject(new Error("Not connected"));
      const t = setTimeout(() => reject(new Error("Timeout")), 8000);
      socketRef.current.emit("message:send", { conversationId, text, clientId }, (ack) => {
        clearTimeout(t);
        ack?.success ? resolve(ack.data) : reject(new Error(ack?.message || "Failed"));
      });
    }), []
  );

  const sendTyping = useCallback((conversationId, isTyping) => {
    socketRef.current?.emit(isTyping ? "typing:start" : "typing:stop", { conversationId });
  }, []);

  const markRead = useCallback((conversationId) => {
    socketRef.current?.emit("messages:read", { conversationId });
    setUnreadMap(p => ({ ...p, [conversationId]: 0 }));
  }, []);

  const joinItinerary = useCallback((itineraryId) => {
    if (!itineraryId) return;
    itineraryRooms.current.add(itineraryId);
    socket?.emit("itinerary:join", itineraryId);
  }, [socket]);

  const leaveItinerary = useCallback((itineraryId) => {
    itineraryRooms.current.delete(itineraryId);
    socket?.emit("itinerary:leave", itineraryId);
  }, [socket]);

  const LIVE_REPORT_EVENTS = ["liveReport:new","liveReport:updated","liveReport:published","liveReport:takendown"];
 
  const onLiveReport = useCallback((handler) => {
    if (!socket) return () => {};
    LIVE_REPORT_EVENTS.forEach(evt => socket.on(evt, handler));
    return () => LIVE_REPORT_EVENTS.forEach(evt => socket.off(evt, handler));
  }, [socket]);

  
  const onFieldReport = useCallback((handler) => {
    if (!socket) return () => {};
    socket.on("fieldReport:new",      handler);
    socket.on("fieldReport:verified", handler);
    return () => {
      socket.off("fieldReport:new",      handler);
      socket.off("fieldReport:verified", handler);
    };
  }, [socket]);

  const joinRegion = useCallback((region) => {
    if (!region) return;
    regionRooms.current.add(region);
    socket?.emit("region:join", region);
  }, [socket]);

  const leaveRegion = useCallback((region) => {
    regionRooms.current.delete(region);
    socket?.emit("region:leave", region);
  }, [socket]);

  const totalUnread = Object.values(unreadMap).reduce((s, n) => s + (n || 0), 0);

  return (
    <SocketContext.Provider value={{
      socket,           // useState — safe for consumers to watch
      isConnected: !!socket,
      onlineUsers, typingUsers, unreadMap, totalUnread,
      // Chat
      joinConversations, subscribeToConversation,
      sendSocketMessage, sendTyping, markRead,
      // Itinerary / live reports
      joinItinerary, leaveItinerary, onLiveReport, onFieldReport,
      joinRegion, leaveRegion,
    }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error("useSocket must be inside SocketProvider");
  return ctx;
};
