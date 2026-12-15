import { sql } from "../config/db.js";



export async function getTransactionsByUserId(req, res) {
    
        try{
            const { userId } = req.params;
            const transactions = await sql`
                SELECT * FROM transactions WHERE user_id = ${userId} ORDER BY created_at DESC;
            `;
            res.status(200).json(transactions);
    
        }catch(error){
            console.error("Error fetching transactions:", error);
            res.status(500).json({ error: "Internal server error" });
    
        }
    
    
    
}


export async function createTransaction(req, res) {
  // title, amount, category, user_id
  try {
    const { title, amount, category, user_id, note, payment_method, created_at } = req.body;

    const numericAmount = Number(amount);
    if (!title || !category || !user_id || !Number.isFinite(numericAmount) || numericAmount === 0) {
      return res.status(400).json({ error: "A title, category, user, and non-zero amount are required" });
    }

    if (created_at !== undefined) {
      const validDate =
        typeof created_at === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(created_at) &&
        new Date(`${created_at}T00:00:00.000Z`).toISOString().slice(0, 10) === created_at;
      if (!validDate) {
        return res.status(400).json({ error: "Transaction date must be a valid YYYY-MM-DD date" });
      }
    }

    const transaction = await sql`
        INSERT INTO transactions(title, amount, category, user_id, note, payment_method, created_at)
        VALUES(
          ${title},
          ${numericAmount},
          ${category},
          ${user_id},
          ${note || null},
          ${payment_method || null},
          COALESCE(${created_at || null}::date, CURRENT_DATE)
        )
        RETURNING *;
        `;
    console.log("Transaction created:", transaction[0]);
    res.status(201).json({
      message: "Transaction created successfully",
      transaction: transaction[0],
    });
  } catch (error) {
    console.error("Error creating transaction:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}


export async function deleteTransaction (req, res) {
  try {
    const { id } = req.params;

    if(isNaN(parseInt(id))) {
      return res.status(400).json({ error: "Invalid transaction ID" });
    }

    const transaction = await sql`
      DELETE FROM transactions WHERE id = ${id} RETURNING *;
    `;
    if (transaction.length === 0) {
      return res.status(404).json({ error: "Transaction not found" });
    }
    console.log("Transaction deleted:", transaction[0]);
    res.status(200).json({
      message: "Transaction deleted successfully",
      transaction: transaction[0],
    });
  } catch (error) {
    console.error("Error deleting transaction:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function getSummaryByUserId (req, res) {
  try {
    const { userId } = req.params;

    const balanceResult = await sql`
      SELECT COALESCE(SUM(amount), 0) as balance FROM transactions WHERE user_id = ${userId}
        
    `
    const incomeResult = await sql`
      SELECT COALESCE(SUM(amount), 0) as income FROM transactions WHERE user_id = ${userId} AND amount > 0
    `;

    const expensesResult = await sql`
      SELECT COALESCE(SUM(amount), 0) as expenses FROM transactions WHERE user_id = ${userId} AND amount < 0
    `;

    res.status(200).json({
      balance: balanceResult[0].balance,
      income: incomeResult[0].income,
      expenses: expensesResult[0].expenses
    });
  } catch (error) {
    console.error("Error fetching transaction summary:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}