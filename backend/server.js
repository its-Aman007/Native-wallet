import express from "express";
import dotenv from "dotenv";
import { sql } from "./config/db.js";
import rateLimiter from "./middleware/rateLimiter.js";
import transactionsRoute from "./routes/transactionsRoute.js";
import job from "./config/cron.js";
// import cors from 'cors';

dotenv.config();

const app = express();

if(process.env.NODE_ENV === "production") job.start(); // Start the cron job only in production environment

// built-in middleware to parse incoming JSON requests
app.use(express.json());
app.use(rateLimiter); // Apply rate limiter middleware to all routes

const PORT = process.env.PORT || 5000;

app.get("/api/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});

async function initDB() {
  try {
    // Attempt to execute a simple query to test the connection
    await sql`CREATE TABLE IF NOT EXISTS transactions(
            id SERIAL PRIMARY KEY,
            user_id VARCHAR(255) NOT NULL,
            title VARCHAR(255) NOT NULL,
            amount DECIMAL(10, 2) NOT NULL,
            category VARCHAR(255) NOT NULL,
            created_at DATE NOT NULL DEFAULT CURRENT_DATE
        )`;
    console.log("Database connection successful");
  } catch (error) {
    console.error("Database connection failed:", error);
    process.exit(1); // Exit the process with an error code
  }
}

app.get("/", (req, res) => {
  res.send("Welcome to the Server");
});

app.use("/api/transactions", transactionsRoute);
// app.use("/api/products", productsRoute);



initDB().then(() => {
  app.listen(PORT, () => {
    console.log("Server is running on port:", PORT);
  });
});
