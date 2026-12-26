import express from "express";
import { randomUUID } from "crypto";
import { sql } from "../config/db.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = express.Router();
router.use(requireAuth);

const validAmount = (value) =>
  Number.isFinite(Number(value)) && Number(value) > 0 && Number(value) <= 10000000;

router.post("/groups", async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    if (!name || name.length > 100) {
      return res.status(400).json({ message: "Valid group name is required" });
    }
    const inviteCode = randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
    const result = await sql`
      WITH new_group AS (
        INSERT INTO split_groups(name, created_by, invite_code)
        VALUES (${name}, ${req.userId}, ${inviteCode})
        RETURNING *
      ),
      new_member AS (
        INSERT INTO split_group_members(group_id, user_id)
        SELECT id, ${req.userId} FROM new_group
      )
      SELECT * FROM new_group
    `;
    res.status(201).json({ success: true, group: result[0] });
  } catch (error) {
    console.error("Create group:", error);
    res.status(500).json({ message: "Unable to create group" });
  }
});

router.get("/groups", async (req, res) => {
  try {
    const groups = await sql`
      SELECT g.*, COUNT(DISTINCT m.id)::int AS member_count
      FROM split_groups g
      JOIN split_group_members m ON m.group_id = g.id
      WHERE EXISTS (
        SELECT 1 FROM split_group_members mine
        WHERE mine.group_id = g.id AND mine.user_id = ${req.userId}
      )
      GROUP BY g.id
      ORDER BY g.created_at DESC
    `;
    res.json({ success: true, groups });
  } catch (error) {
    console.error("List groups:", error);
    res.status(500).json({ message: "Unable to fetch groups" });
  }
});

router.post("/groups/join", async (req, res) => {
  try {
    const code = String(req.body.inviteCode || "").trim().toUpperCase();
    const joined = await sql`
      INSERT INTO split_group_members(group_id, user_id)
      SELECT id, ${req.userId} FROM split_groups
      WHERE invite_code = ${code}
      ON CONFLICT(group_id, user_id) DO NOTHING
      RETURNING group_id
    `;
    if (!joined.length) {
      const existing = await sql`
        SELECT g.id FROM split_groups g
        JOIN split_group_members m ON m.group_id = g.id
        WHERE g.invite_code = ${code} AND m.user_id = ${req.userId}
      `;
      if (!existing.length) return res.status(404).json({ message: "Invalid invitation code" });
    }
    res.json({ success: true, message: "Joined group" });
  } catch (error) {
    console.error("Join group:", error);
    res.status(500).json({ message: "Unable to join group" });
  }
});

router.post("/groups/:groupId/expenses", async (req, res) => {
  try {
    const { groupId } = req.params;
    const title = String(req.body.title || "").trim();
    const total = Number(req.body.totalAmount);
    const splitType = req.body.splitType;
    const splits = req.body.splits;
    if (!title || title.length > 150 || !validAmount(total) ||
        !["equal", "custom"].includes(splitType) ||
        !Array.isArray(splits) || splits.length === 0 || splits.length > 100) {
      return res.status(400).json({ message: "Invalid expense details" });
    }
    const cents = (value) => Math.round(Number(value) * 100);
    if (splits.some((share) =>
      typeof share.userId !== "string" ||
      !Number.isFinite(Number(share.amount)) ||
      Number(share.amount) < 0
    )) return res.status(400).json({ message: "Invalid expense shares" });

    if (cents(splits.reduce((sum, share) => sum + Number(share.amount), 0)) !== cents(total)) {
      return res.status(400).json({ message: "Split amounts must equal total expense" });
    }
    const uniqueUsers = new Set(splits.map((share) => share.userId));
    if (uniqueUsers.size !== splits.length) {
      return res.status(400).json({ message: "Duplicate expense members" });
    }
    const payer = await sql`
      SELECT id FROM split_group_members
      WHERE group_id = ${groupId} AND user_id = ${req.userId}
    `;
    const members = await sql`
      SELECT user_id FROM split_group_members
      WHERE group_id = ${groupId}
        AND user_id = ANY(${splits.map((share) => share.userId)})
    `;
    if (!payer.length || members.length !== splits.length || !uniqueUsers.has(req.userId)) {
      return res.status(403).json({ message: "You or one selected member is not in this group" });
    }
    const splitData = splits.map((share) => ({
      user_id: share.userId,
      share_amount: (cents(share.amount) / 100).toFixed(2),
    }));
    const result = await sql`
      WITH new_expense AS (
        INSERT INTO split_expenses(group_id, paid_by, title, total_amount, split_type)
        VALUES (${groupId}, ${req.userId}, ${title}, ${total}, ${splitType})
        RETURNING *
      ),
      new_shares AS (
        INSERT INTO expense_splits(expense_id, user_id, share_amount)
        SELECT e.id, s.user_id, s.share_amount::numeric
        FROM new_expense e
        CROSS JOIN jsonb_to_recordset(${JSON.stringify(splitData)}::jsonb)
          AS s(user_id text, share_amount text)
      )
      SELECT * FROM new_expense
    `;
    res.status(201).json({ success: true, expense: result[0] });
  } catch (error) {
    console.error("Add expense:", error);
    res.status(500).json({ message: "Unable to add expense" });
  }
});

router.get("/groups/:groupId", async (req, res) => {
  try {
    const { groupId } = req.params;
    const member = await sql`
      SELECT id FROM split_group_members
      WHERE group_id = ${groupId} AND user_id = ${req.userId}
    `;
    if (!member.length) return res.status(403).json({ message: "You are not a group member" });
    const [group] = await sql`SELECT * FROM split_groups WHERE id = ${groupId}`;
    const members = await sql`
      SELECT user_id FROM split_group_members WHERE group_id = ${groupId} ORDER BY joined_at
    `;
    const expenses = await sql`
      SELECT e.*, COALESCE(json_agg(
        json_build_object('userId', es.user_id, 'amount', es.share_amount)
      ) FILTER (WHERE es.id IS NOT NULL), '[]') AS splits
      FROM split_expenses e
      LEFT JOIN expense_splits es ON es.expense_id = e.id
      WHERE e.group_id = ${groupId}
      GROUP BY e.id
      ORDER BY e.created_at DESC
    `;
    res.json({ success: true, group, members: members.map((item) => item.user_id), expenses });
  } catch (error) {
    console.error("Get group:", error);
    res.status(500).json({ message: "Unable to fetch group" });
  }
});

router.get("/groups/:groupId/balances", async (req, res) => {
  try {
    const { groupId } = req.params;
    const member = await sql`
      SELECT id FROM split_group_members
      WHERE group_id = ${groupId} AND user_id = ${req.userId}
    `;
    if (!member.length) return res.status(403).json({ message: "You are not a group member" });
    const balances = await sql`
      WITH shares AS (
        SELECT es.user_id, SUM(es.share_amount) AS share_total
        FROM expense_splits es
        JOIN split_expenses e ON e.id = es.expense_id
        WHERE e.group_id = ${groupId}
        GROUP BY es.user_id
      ),
      paid AS (
        SELECT paid_by AS user_id, SUM(total_amount) AS paid_total
        FROM split_expenses WHERE group_id = ${groupId} GROUP BY paid_by
      )
      SELECT m.user_id,
        COALESCE(p.paid_total, 0) - COALESCE(s.share_total, 0) AS balance
      FROM split_group_members m
      LEFT JOIN paid p ON p.user_id = m.user_id
      LEFT JOIN shares s ON s.user_id = m.user_id
      WHERE m.group_id = ${groupId}
    `;
    res.json({ success: true, balances });
  } catch (error) {
    console.error("Get balances:", error);
    res.status(500).json({ message: "Unable to calculate balances" });
  }
});

export default router;
