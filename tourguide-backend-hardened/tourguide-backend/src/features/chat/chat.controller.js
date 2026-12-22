const mongoose = require("mongoose");
const { Conversation, Message } = require("./chat.model");
const User = require("../users/user.model");
const chat = require("./chat.service");
const { sendInquiryNotificationEmail } = require("../../integrations/email");
const { parsePagination } = require("../../shared/utils/pagination");
const { AppError } = require("../../core/errors/AppError");
const config = require("../../config/env");
const logger = require("../../shared/utils/logger");

const SERVICE_TYPES = ["hotel", "transport", "rental", "guide", "general"];

// All conversations the logged-in user is part of (bounded).
exports.getConversations = async (req, res, next) => {
  try {
    const convos = await Conversation.find({ participants: req.user._id })
      .populate("participants", "firstName lastName role profileImage")
      .sort({ lastMessageAt: -1 })
      .limit(200);
    res.json({ success: true, data: convos });
  } catch (err) { next(err); }
};

exports.startConversation = async (req, res, next) => {
  try {
    const { recipientId, serviceType, serviceId } = req.body;
    if (!mongoose.isValidObjectId(recipientId)) throw new AppError("A valid recipientId is required.", 400);
    if (serviceId !== undefined && serviceId !== null && !mongoose.isValidObjectId(serviceId)) throw new AppError("Invalid serviceId.", 400);
    if (String(recipientId) === String(req.user._id)) throw new AppError("Cannot message yourself.", 400);

    const recipient = await User.findOne({ _id: recipientId, isActive: true }).select("_id");
    if (!recipient) throw new AppError("Recipient not found.", 404);

    const pair = { participants: { $all: [req.user._id, recipientId], $size: 2 }, ...(serviceId ? { service: serviceId } : {}) };
    let convo = await Conversation.findOne(pair).populate("participants", "firstName lastName role");
    let created = false;

    if (!convo) {
      convo = await Conversation.create({
        participants: [req.user._id, recipientId],
        serviceType: SERVICE_TYPES.includes(serviceType) ? serviceType : "general",
        service: serviceId || undefined,
        unreadCount: { [String(recipientId)]: 0, [String(req.user._id)]: 0 },
      });
      await convo.populate("participants", "firstName lastName role");
      created = true;

      // Put the participants' live sockets straight into the new room.
      const io = req.app.get("io");
      if (io) convo.participants.forEach((p) => io.in(`user:${p._id}`).socketsJoin(String(convo._id)));
    }
    res.status(created ? 201 : 200).json({ success: true, data: convo });
  } catch (err) { next(err); }
};

exports.getMessages = async (req, res, next) => {
  try {
    const { limit, skip } = parsePagination(req.query, { page: 1, limit: 40, maxLimit: 100 });
    const convo = await Conversation.exists({ _id: req.params.id, participants: req.user._id });
    if (!convo) throw new AppError("Conversation not found.", 404);

    const messages = await Message.find({ conversation: req.params.id })
      .populate("sender", "firstName lastName role")
      .sort({ createdAt: -1 }).skip(skip).limit(limit);

    await chat.markRead(req.params.id, req.user._id);
    res.json({ success: true, data: messages.reverse() });
  } catch (err) { next(err); }
};

exports.sendMessage = async (req, res, next) => {
  try {
    const { message, convo, created } = await chat.postMessage({
      conversationId: req.params.id, user: req.user, text: req.body.text, clientId: req.body.clientId,
    });
    if (created) {
      const io = req.app.get("io");
      io?.to(String(convo._id)).emit("message:new", message);

      const others = convo.participants.filter((p) => String(p) !== String(req.user._id));
      User.find({ _id: { $in: others } }).select("firstName email").then((recipients) => {
        recipients.forEach((r) => {
          sendInquiryNotificationEmail(r.email, r.firstName, `${req.user.firstName} ${req.user.lastName}`,
            message.text.slice(0, 140), `${config.CLIENT_URL}/chat/${convo._id}`)
            .catch((e) => logger.warn("Inquiry email failed", { error: e.message }));
        });
      }).catch((e) => logger.warn("Recipient lookup failed", { error: e.message }));
    }
    res.status(created ? 201 : 200).json({ success: true, data: message });
  } catch (err) { next(err); }
};

exports.getUnreadCount = async (req, res, next) => {
  try {
    const key = `unreadCount.${req.user._id}`;
    const [row] = await Conversation.aggregate([
      { $match: { participants: req.user._id } },
      { $group: { _id: null, total: { $sum: { $ifNull: [`$${key}`, 0] } } } },
    ]);
    res.json({ success: true, data: { total: row?.total || 0 } });
  } catch (err) { next(err); }
};
