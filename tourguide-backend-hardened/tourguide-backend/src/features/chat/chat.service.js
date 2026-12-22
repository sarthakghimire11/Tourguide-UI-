/** Single code path for posting a message — used by both REST and Socket.IO. */
const { Conversation, Message } = require("./chat.model");
const { AppError } = require("../../core/errors/AppError");

const MAX_TEXT = 2000;

const cleanText = (text) => {
  if (typeof text !== "string" || !text.trim()) throw new AppError("Message text is required.", 400);
  if (text.length > MAX_TEXT) throw new AppError(`Message is too long (max ${MAX_TEXT} characters).`, 400);
  return text.trim();
};

const cleanClientId = (id) => (typeof id === "string" && /^[\w-]{6,64}$/.test(id) ? id : undefined);

/**
 * @returns {{message, convo, created:boolean}} created=false when this clientId was already stored
 *          (the caller must then NOT broadcast again).
 */
async function postMessage({ conversationId, user, text, clientId }) {
  const body = cleanText(text);
  const cid = cleanClientId(clientId);
  const convo = await Conversation.findOne({ _id: conversationId, participants: user._id });
  if (!convo) throw new AppError("Conversation not found.", 404);

  let msg;
  let created = true;
  try {
    msg = await Message.create({ conversation: convo._id, sender: user._id, text: body, readBy: [user._id], ...(cid ? { clientId: cid } : {}) });
  } catch (err) {
    if (err.code === 11000 && cid) {
      msg = await Message.findOne({ conversation: convo._id, sender: user._id, clientId: cid });
      created = false;
    } else throw err;
  }
  await msg.populate("sender", "firstName lastName role");

  if (created) {
    const others = convo.participants.filter((p) => String(p) !== String(user._id));
    const inc = {};
    others.forEach((pid) => { inc[`unreadCount.${pid}`] = 1; });   // atomic: no lost updates
    await Conversation.updateOne(
      { _id: convo._id },
      { $set: { lastMessage: body.slice(0, 100), lastMessageAt: new Date() }, ...(others.length ? { $inc: inc } : {}) }
    );
  }
  return { message: msg, convo, created };
}

const markRead = async (conversationId, userId) => {
  await Message.updateMany({ conversation: conversationId, readBy: { $ne: userId } }, { $addToSet: { readBy: userId } });
  await Conversation.updateOne({ _id: conversationId }, { $set: { [`unreadCount.${userId}`]: 0 } });
};

module.exports = { postMessage, markRead, MAX_TEXT };
