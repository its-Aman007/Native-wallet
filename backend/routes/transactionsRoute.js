import express from "express";
import { sql } from "../config/db.js";
import { getTransactionsByUserId } from "../controllers/transactionsController.js";
import { createTransaction } from "../controllers/transactionsController.js";
import { deleteTransaction } from "../controllers/transactionsController.js";
import { getSummaryByUserId } from "../controllers/transactionsController.js"; // Import the new controller function



const router = express.Router();
router.get("/summary/:userId",getSummaryByUserId); // Add this line to handle the summary route

router.get("/:userId",getTransactionsByUserId); 

router.post("/",createTransaction);

router.delete("/:id",deleteTransaction);



export default router;