import { neon } from "@neondatabase/serverless";
import "dotenv/config";

// Creates a connection pool to the database using the connection string from the environment variable.
export const sql = neon(process.env.DATABASE_URL);
