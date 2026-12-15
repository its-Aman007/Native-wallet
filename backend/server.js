
import "dotenv/config";
import express from "express";
import cors from "cors";

import { sql } from "./config/db.js";
import rateLimiter from "./middleware/rateLimiter.js";
import transactionsRoute from "./routes/transactionsRoute.js";
import assistantRoute from "./routes/assistantRoute.js";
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
