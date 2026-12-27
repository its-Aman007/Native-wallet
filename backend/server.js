
import "dotenv/config";
import express from "express";
import cors from "cors";

import { sql } from "./config/db.js";
import rateLimiter from "./middleware/rateLimiter.js";
import transactionsRoute from "./routes/transactionsRoute.js";
import assistantRoute from "./routes/assistantRoute.js";
import splitRoute from "./routes/splitRoutes.js";
import paymentRoute from "./routes/paymentRoutes.js";
import notificationsRoute from "./routes/notificationsRoute.js";
import job from "./config/cron.js";

import { clerkMiddleware } from "@clerk/express";

const app = express();

const PORT = process.env.PORT || 5000;

// Allowed frontend origins
const allowedOrigins = [
  "https://wallet-tracked.netlify.app",
  "http://localhost:8081",
  "http://localhost:19006",
  "http://localhost:3000",
  "http://localhost:5173"
];

// CORS configuration - MUST be before Clerk and API routes
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      console.error("Blocked CORS origin:", origin);
      return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true
  })
);

// Global middleware
app.use(express.json());

// Health check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    message: "Native Wallet API is running"
  });
});

// Clerk authentication middleware
app.use(
  clerkMiddleware({
    publishableKey:
      process.env.CLERK_PUBLISHABLE_KEY ||
      process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY,
    secretKey: process.env.CLERK_SECRET_KEY
  })
);

// Initialize database
async function initDB() {
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS transactions (
        id SERIAL PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        title VARCHAR(255) NOT NULL,
        amount DECIMAL(10, 2) NOT NULL,
        category VARCHAR(255) NOT NULL,
        note TEXT,
        payment_method VARCHAR(50),
        created_at DATE NOT NULL DEFAULT CURRENT_DATE
      )
    `;

    await sql`
      ALTER TABLE transactions
      ADD COLUMN IF NOT EXISTS note TEXT
    `;

    await sql`
      ALTER TABLE transactions
      ADD COLUMN IF NOT EXISTS payment_method VARCHAR(50)
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS wallet_profiles (
        user_id VARCHAR(255) PRIMARY KEY,
        display_name VARCHAR(100),
        upi_id VARCHAR(255) NOT NULL,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS idx_wallet_profiles_upi ON wallet_profiles(LOWER(upi_id))`;

    await sql`
      CREATE TABLE IF NOT EXISTS split_groups (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(100) NOT NULL,
        created_by VARCHAR(255) NOT NULL,
        invite_code VARCHAR(50) UNIQUE NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS split_group_members (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        group_id UUID NOT NULL REFERENCES split_groups(id) ON DELETE CASCADE,
        user_id VARCHAR(255) NOT NULL,
        display_name VARCHAR(100),
        joined_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(group_id, user_id)
      )
    `;
    await sql`
      ALTER TABLE split_group_members
      ADD COLUMN IF NOT EXISTS display_name VARCHAR(100)
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS split_expenses (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        group_id UUID NOT NULL REFERENCES split_groups(id) ON DELETE CASCADE,
        paid_by VARCHAR(255) NOT NULL,
        title VARCHAR(150) NOT NULL,
        total_amount NUMERIC(12,2) NOT NULL CHECK(total_amount > 0),
        split_type VARCHAR(20) NOT NULL CHECK(split_type IN ('equal', 'custom')),
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS expense_splits (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        expense_id UUID NOT NULL REFERENCES split_expenses(id) ON DELETE CASCADE,
        user_id VARCHAR(255) NOT NULL,
        share_amount NUMERIC(12,2) NOT NULL CHECK(share_amount >= 0),
        created_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(expense_id, user_id)
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS payment_requests (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        from_user VARCHAR(255) NOT NULL,
        to_user VARCHAR(255) NOT NULL,
        amount NUMERIC(12,2) NOT NULL CHECK(amount > 0),
        description VARCHAR(255),
        status VARCHAR(20) DEFAULT 'pending'
          CHECK(status IN ('pending', 'initiated', 'reported_paid', 'verified', 'rejected', 'expired')),
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS upi_payment_attempts (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        payer_user_id VARCHAR(255) NOT NULL,
        payee_user_id VARCHAR(255),
        payee_upi_id VARCHAR(255) NOT NULL,
        amount NUMERIC(12,2) NOT NULL CHECK(amount > 0),
        reference_id VARCHAR(100) UNIQUE NOT NULL,
        description VARCHAR(255),
        status VARCHAR(20) NOT NULL DEFAULT 'initiated'
          CHECK(status IN ('initiated', 'pending', 'success', 'failed', 'reported_paid')),
        payment_request_id UUID REFERENCES payment_requests(id),
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS wallet_push_tokens (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id VARCHAR(255) NOT NULL,
        push_token VARCHAR(255) NOT NULL UNIQUE,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS wallet_notifications (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id VARCHAR(255) NOT NULL,
        title VARCHAR(120) NOT NULL,
        body VARCHAR(255) NOT NULL,
        data JSONB NOT NULL DEFAULT '{}'::jsonb,
        read_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_group_members_user ON split_group_members(user_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_expenses_group ON split_expenses(group_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_expense_splits_user ON expense_splits(user_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_payment_requests_to ON payment_requests(to_user, status)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_upi_attempts_payer ON upi_payment_attempts(payer_user_id, created_at DESC)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_wallet_notifications_user ON wallet_notifications(user_id, created_at DESC)`;

    console.log("Database connection successful");
  } catch (error) {
    console.error("Database connection failed:", error);
    process.exit(1);
  }
}

// Welcome route
app.get("/", (req, res) => {
  res.send("Welcome to the Server");
});

// API routes
app.use("/api/transactions", rateLimiter, transactionsRoute);
app.use("/api/assistant", rateLimiter, assistantRoute);
app.use("/api/split", rateLimiter, splitRoute);
app.use("/api/payments", rateLimiter, paymentRoute);
app.use("/api/notifications", rateLimiter, notificationsRoute);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: "API endpoint not found."
  });
});

// Global error handler
app.use((error, req, res, next) => {
  console.error("Unhandled API error:", {
    name: error instanceof Error ? error.name : "UnknownError",
    status: error?.status,
    message: error instanceof Error ? error.message : String(error)
  });

  if (res.headersSent) {
    return next(error);
  }

  res.status(500).json({
    error: "Internal server error."
  });
});

// Start cron job only in production
if (process.env.NODE_ENV === "production") {
  job.start();
}

// Start server after database initialization
initDB().then(() => {
  app.listen(PORT, () => {
    console.log("Native Wallet server is running on port:", PORT);
  });
});
