const mongoose = require("mongoose");


const conversationSchema = new mongoose.Schema(
  {
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }],
    serviceType: { type: String, enum: ["hotel", "transport", "rental", "guide", "general"] },
    service: { type: mongoose.Schema.Types.ObjectId },   // optional service ref
    lastMessage: { type: String, default: "" },
    lastMessageAt: { type: Date, default: Date.now },
    unreadCount: {
      // keyed by userId string → number of unread messages for that participant
      type: Map,
      of: Number,
      default: {},
    },
  },
  { timestamps: true }
);

conversationSchema.index({ participants: 1 });

const messageSchema = new mongoose.Schema(
  {
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: "Conversation", required: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    text: { type: String, required: true, trim: true, maxlength: 2000 },
    readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    // Allow attaching an image (Cloudinary URL)
    imageUrl: { type: String },
    // Client-generated id → makes sending idempotent (socket retry + REST fallback never double-post)
    clientId: { type: String, maxlength: 64 },
  },
  { timestamps: true }
);

messageSchema.index({ conversation: 1, createdAt: -1 });
messageSchema.index(
  { conversation: 1, sender: 1, clientId: 1 },
  { unique: true, partialFilterExpression: { clientId: { $type: "string" } } }
);

const Conversation = mongoose.model("Conversation", conversationSchema);
const Message      = mongoose.model("Message",      messageSchema);

module.exports = { Conversation, Message };
