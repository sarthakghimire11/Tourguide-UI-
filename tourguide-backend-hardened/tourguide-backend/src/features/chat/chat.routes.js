const express = require("express");
const { param } = require("express-validator");
const router = express.Router();
const ctrl = require("./chat.controller");
const { protect } = require("../../core/middleware/auth");
const { handleValidation } = require("../../shared/validators");

const idRule = [param("id").isMongoId().withMessage("Invalid conversation ID"), handleValidation];

router.use(protect);

router.get("/conversations", ctrl.getConversations);
router.post("/conversations", ctrl.startConversation);
router.get("/conversations/:id/messages", idRule, ctrl.getMessages);
router.post("/conversations/:id/messages", idRule, ctrl.sendMessage);
router.get("/unread-count", ctrl.getUnreadCount);

module.exports = router;
