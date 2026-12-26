import express from "express";
import { randomUUID } from "crypto";
import { sql } from "../config/db.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = express.Router();
router.use(requireAuth);

const validAmount = (value) =>
  Number.isFinite(Number(value)) && Number(value) > 0 && Number(value) <= 10000000;

router.put("/profile", async (req, res) => {
  try {
    const displayName = String(req.body.displayName || "").trim().slice(0, 100);
    const upiId = String(req.body.upiId || "").trim();
    if (!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/i.test(upiId)) {
      return res.status(400).json({ message: "Enter a valid UPI ID" });
    }
    const result = await sql`
      INSERT INTO wallet_profiles(user_id, display_name, upi_id)
      VALUES (${req.userId}, ${displayName || null}, ${upiId})
      ON CONFLICT(user_id) DO UPDATE
      SET display_name = EXCLUDED.display_name, upi_id = EXCLUDED.upi_id, updated_at = NOW()
      RETURNING *
    `;
    res.json({ success: true, profile: result[0] });
  } catch (error) {
    console.error("Save UPI profile:", error);
    res.status(500).json({ message: "Unable to save UPI profile" });
  }
});

router.get("/profile", async (req, res) => {
  const result = await sql`
    SELECT * FROM wallet_profiles WHERE user_id = ${req.userId}
  `;
  res.json({ success: true, profile: result[0] || null });
});

router.post("/attempts", async (req, res) => {
  try {
    const amount = Number(req.body.amount);
    const payeeUpiId = String(req.body.payeeUpiId || "").trim();
    const description = String(req.body.description || "Native Wallet payment").slice(0, 255);
    if (!validAmount(amount) || !/^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/i.test(payeeUpiId)) {
      return res.status(400).json({ message: "Enter valid payment details" });
    }
    const referenceId = `NW${Date.now()}${randomUUID().replaceAll("-", "").slice(0, 8)}`;
    const result = await sql`
      INSERT INTO upi_payment_attempts(
        payer_user_id, payee_user_id, payee_upi_id, amount, reference_id,
        description, payment_request_id, status
      )
      VALUES (
        ${req.userId}, ${req.body.payeeUserId || null}, ${payeeUpiId},
        ${amount}, ${referenceId}, ${description},
        ${req.body.paymentRequestId || null}, 'initiated'
      )
      RETURNING *
    `;
    res.status(201).json({ success: true, attempt: result[0] });
  } catch (error) {
    console.error("Create payment attempt:", error);
    res.status(500).json({ message: "Unable to create payment attempt" });
  }
});

router.patch("/attempts/:id/status", async (req, res) => {
  try {
    const status = String(req.body.status || "");
    if (!["reported_paid", "failed", "pending"].includes(status)) {
      return res.status(400).json({ message: "Invalid payment status" });
    }
    const result = await sql`
      UPDATE upi_payment_attempts
      SET status = ${status}, updated_at = NOW()
      WHERE id = ${req.params.id} AND payer_user_id = ${req.userId}
      RETURNING *
    `;
    if (!result.length) return res.status(404).json({ message: "Payment attempt not found" });
    res.json({ success: true, attempt: result[0] });
  } catch (error) {
    console.error("Update payment attempt:", error);
    res.status(500).json({ message: "Unable to update payment attempt" });
  }
});

router.get("/attempts", async (req, res) => {
  const attempts = await sql`
    SELECT * FROM upi_payment_attempts
    WHERE payer_user_id = ${req.userId}
    ORDER BY created_at DESC
  `;
  res.json({ success: true, attempts });
});

router.post("/requests", async (req, res) => {
  try {
    const amount = Number(req.body.amount);
    const toUserId = String(req.body.toUserId || "");
    if (!toUserId || toUserId === req.userId || !validAmount(amount)) {
      return res.status(400).json({ message: "Invalid payment request" });
    }
    const recipient = await sql`
      SELECT user_id FROM wallet_profiles WHERE user_id = ${req.userId}
    `;
    if (!recipient.length) {
      return res.status(400).json({ message: "Set up your receiving UPI ID first" });
    }
    const result = await sql`
      INSERT INTO payment_requests(from_user, to_user, amount, description)
      VALUES (
        ${req.userId}, ${toUserId}, ${amount},
        ${String(req.body.description || "Payment request").slice(0, 255)}
      )
      RETURNING *
    `;
    res.status(201).json({ success: true, request: result[0] });
  } catch (error) {
    console.error("Create payment request:", error);
    res.status(500).json({ message: "Unable to create request" });
  }
});

router.get("/requests", async (req, res) => {
  const requests = await sql`
    SELECT r.*, p.upi_id
    FROM payment_requests r
    LEFT JOIN wallet_profiles p ON p.user_id = r.from_user
    WHERE r.to_user = ${req.userId}
    ORDER BY r.created_at DESC
  `;
  res.json({ success: true, requests });
});

export default router;
