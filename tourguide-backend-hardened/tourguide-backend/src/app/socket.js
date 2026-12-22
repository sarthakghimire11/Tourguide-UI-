/**
 * Socket.IO — authenticated, membership-checked, single-instance.
 *
 *  • Handshake: Bearer access token (same rules as REST: active user, not issued before a password change).
 *  • On connect the server itself joins the user to `user:<id>` and every conversation they belong to
 *    (so reconnects restore rooms with no client trust) and sends a presence snapshot.
 *  • Every room-scoped event is checked against rooms the server granted; a client can't read/type/mark-read
 *    in a conversation it isn't a participant of.
 *  • Message sends are idempotent (clientId), rate-limited and share one code path with REST.
 *  • When the access token expires the socket is closed (server disconnect) so the client re-authenticates.
 *
 * SCALING NOTE: presence (`online`) is held in this process's memory — correct for ONE Render instance.
 * Running >1 instance needs @socket.io/redis-adapter (+ Redis presence); see DEPLOY.md.
 */
const { Conversation } = require("../features/chat/chat.model");
const { Itinerary } = require("../features/itineraries/itinerary.model");
const chat = require("../features/chat/chat.service");
const { resolveUser } = require("../core/middleware/auth");
const logger = require("../shared/utils/logger");
const mongoose = require("mongoose");

const VALID_REGIONS = [
  "Kathmandu", "Solukhumbu", "Kaski", "Mustang", "Manang", "Dolpa",
  "Humla", "Taplejung", "Sindhupalchok", "Rasuwa", "Dolakha", "Gorkha",
];
const MAX_ROOMS = 500;

const isId = (v) => typeof v === "string" && mongoose.isValidObjectId(v);

/** Tiny token bucket: `max` events per `windowMs` per socket. */
const makeLimiter = (max, windowMs) => {
  let tokens = max; let last = Date.now();
  return () => {
    const now = Date.now();
    tokens = Math.min(max, tokens + ((now - last) / windowMs) * max); last = now;
    if (tokens < 1) return false;
    tokens -= 1; return true;
  };
};

const setupSocket = (io) => {
  const online = new Map();            // userId -> Set(socket.id)
  const isOnline = (id) => online.has(String(id));

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (typeof token !== "string" || !token) return next(new Error("Authentication required"));
      const { user, decoded } = await resolveUser(token);
      if (!user) return next(new Error("Invalid token"));
      socket.user = user;
      socket.tokenExpMs = decoded.exp * 1000;
      next();
    } catch (err) {
      if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError" || err.name === "NotBeforeError") {
        return next(new Error("Invalid token"));
      }
      logger.error("Socket auth failure", { error: err.message });
      next(new Error("Authentication unavailable"));
    }
  });

  io.on("connection", (socket) => {
    const user = socket.user;
    const userId = String(user._id);
    const canSend = makeLimiter(10, 10_000);

    // Close the socket when the access token expires → client refreshes and reconnects.
    const expiryTimer = setTimeout(() => socket.disconnect(true), Math.max(1000, socket.tokenExpMs - Date.now()));
    expiryTimer.unref?.();

    socket.join(`user:${userId}`);
    if (user.role === "admin") socket.join("fieldReports:all");

    // Presence bookkeeping is synchronous (so two tabs opening/closing in quick succession can't race).
    let contacts = [];
    const wasOnline = online.has(userId);
    if (!wasOnline) online.set(userId, new Set());
    online.get(userId).add(socket.id);
    socket.on("disconnect", () => {
      clearTimeout(expiryTimer);
      const set = online.get(userId);
      if (!set) return;
      set.delete(socket.id);
      if (!set.size) {
        online.delete(userId);
        contacts.forEach((cid) => io.to(`user:${cid}`).emit("user:online", { userId, online: false }));
      }
    });

    // Room restore + presence run asynchronously, but ALL handlers below are registered synchronously
    // (events the client emits right after "connect" must never be dropped). Handlers that depend on
    // the restored rooms `await ready` first.
    const ready = (async () => {
      try {
        const convos = await Conversation.find({ participants: user._id }).select("participants").sort({ lastMessageAt: -1 }).limit(MAX_ROOMS).lean();
        const contactSet = new Set();
        convos.forEach((c) => {
          socket.join(String(c._id));
          c.participants.forEach((p) => { if (String(p) !== userId) contactSet.add(String(p)); });
        });
        contacts = [...contactSet];
      } catch (err) {
        logger.error("Socket room restore failed", { error: err.message });
      }
      if (socket.disconnected) return;

      // Presence: tell contacts (not the whole world) and give this socket a snapshot of its contacts.
      if (!wasOnline) contacts.forEach((cid) => io.to(`user:${cid}`).emit("user:online", { userId, online: true }));
      const snapshot = {}; contacts.forEach((cid) => { snapshot[cid] = isOnline(cid); });
      socket.emit("presence:snapshot", snapshot);
    })();

    /** Re-validates + (re)joins requested conversations. Safe to call repeatedly (idempotent). */
    socket.on("conversations:join", async (ids) => {
      try {
        if (!Array.isArray(ids)) return;
        const wanted = ids.filter(isId).slice(0, MAX_ROOMS);
        if (!wanted.length) return;
        const valid = await Conversation.find({ _id: { $in: wanted }, participants: user._id }).select("_id").lean();
        valid.forEach((c) => { const id = String(c._id); socket.join(id); });
      } catch (err) { logger.warn("conversations:join failed", { error: err.message }); }
    });

    socket.on("message:send", async (data, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      try {
        if (!data || !isId(data.conversationId)) return reply({ success: false, message: "Invalid conversation." });
        if (!canSend()) return reply({ success: false, message: "You are sending messages too quickly." });
        const { message, convo, created } = await chat.postMessage({
          conversationId: data.conversationId, user, text: data.text, clientId: data.clientId,
        });
        socket.join(String(convo._id));
        if (created) {
          io.to(String(convo._id)).emit("message:new", message);
          convo.participants.forEach((pid) => {
            if (String(pid) !== userId) io.to(`user:${pid}`).emit("unread:increment", { conversationId: String(convo._id) });
          });
        }
        reply({ success: true, data: message });
      } catch (err) {
        reply({ success: false, message: err.statusCode && err.statusCode < 500 ? err.message : "Could not send message." });
        if (!err.statusCode || err.statusCode >= 500) logger.error("message:send failed", { error: err.message });
      }
    });

    socket.on("messages:read", async (payload) => {
      try {
        await ready;
        const conversationId = payload?.conversationId;
        if (!isId(conversationId) || !socket.rooms.has(conversationId)) return;   // membership enforced
        await chat.markRead(conversationId, user._id);
        socket.to(conversationId).emit("messages:seen", { conversationId, userId });
      } catch (err) { logger.warn("messages:read failed", { error: err.message }); }
    });

    const typing = (evt) => async (payload) => {
      await ready;
      const conversationId = payload?.conversationId;
      if (!isId(conversationId) || !socket.rooms.has(conversationId)) return;
      socket.to(conversationId).emit(evt, { conversationId, userId, ...(evt === "typing:start" ? { name: user.firstName } : {}) });
    };
    socket.on("typing:start", typing("typing:start"));
    socket.on("typing:stop", typing("typing:stop"));

    // Itinerary rooms — only PUBLISHED itineraries (admins may preview drafts).
    socket.on("itinerary:join", async (id) => {
      try {
        if (!isId(id)) return;
        const filter = user.role === "admin" ? { _id: id } : { _id: id, isPublished: true };
        if (await Itinerary.exists(filter)) socket.join(`itinerary:${id}`);
      } catch (err) { logger.warn("itinerary:join failed", { error: err.message }); }
    });
    socket.on("itinerary:leave", (id) => { if (isId(id)) socket.leave(`itinerary:${id}`); });

    socket.on("region:join", (region) => { if (typeof region === "string" && VALID_REGIONS.includes(region)) socket.join(`region:${region}`); });
    socket.on("region:leave", (region) => { if (typeof region === "string") socket.leave(`region:${region}`); });

    socket.on("fieldReports:join", () => { if (user.role === "admin") socket.join("fieldReports:all"); });

    // Presence lookup — limited to people the caller actually shares a conversation with.
    socket.on("users:online", async (userIds, ack) => {
      await ready;
      const result = {};
      if (Array.isArray(userIds)) {
        const allowed = new Set(contacts);
        userIds.slice(0, 100).forEach((id) => { if (typeof id === "string" && allowed.has(id)) result[id] = isOnline(id); });
      }
      if (typeof ack === "function") ack(result);
    });
  });

  return { isOnline, onlineCount: () => online.size };
};

module.exports = setupSocket;
