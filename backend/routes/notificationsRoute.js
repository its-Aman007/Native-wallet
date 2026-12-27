import express from "express";
import { sql } from "../config/db.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = express.Router();
router.use(requireAuth);

router.post("/device", async (req, res) => {
  try {
    const pushToken = String(req.body.pushToken || "");
    if (!/^Expo(nent)?PushToken\[[A-Za-z0-9_-]+\]$/.test(pushToken)) {
      return res.status(400).json({ message: "Invalid Expo push token" });
    }
    await sql`
      INSERT INTO wallet_push_tokens(user_id, push_token)
      VALUES (${req.userId}, ${pushToken})
      ON CONFLICT(push_token) DO UPDATE
      SET user_id = EXCLUDED.user_id, updated_at = NOW()
    `;
    res.json({ success: true });
  } catch (error) {
    console.error("Register notification device:", error);
    res.status(500).json({ message: "Unable to register this device for notifications" });
  }
});

router.get("/", async (req, res) => {
  try {
    const notifications = await sql`
      SELECT id, title, body, data, read_at, created_at
      FROM wallet_notifications
      WHERE user_id = ${req.userId}
      ORDER BY created_at DESC
      LIMIT 50
    `;
    res.json({ success: true, notifications });
  } catch (error) {
    console.error("List notifications:", error);
    res.status(500).json({ message: "Unable to load notifications" });
  }
});

router.patch("/:id/read", async (req, res) => {
  try {
    const notification = await sql`
      UPDATE wallet_notifications
      SET read_at = COALESCE(read_at, NOW())
      WHERE id = ${req.params.id} AND user_id = ${req.userId}
      RETURNING id
    `;
    if (!notification.length) {
      return res.status(404).json({ message: "Notification not found" });
    }
    res.json({ success: true });
  } catch (error) {
    console.error("Mark notification read:", error);
    res.status(500).json({ message: "Unable to update notification" });
  }
});

export default router;
