// src/leads/salesAuth.js
//
// Sign-in for the YazhSey sales team (the Demo Leads dashboard). Sessions
// live in sales_sessions, apart from lender `sessions` and
// `super_admin_sessions`, so no token works on another group's routes.

import { randomBytes, randomInt } from "node:crypto";

import { query } from "../db/connection.js";
import { createPasswordRecord, verifyPassword } from "../services/auth.js";
import { asyncHandler } from "../util/asyncHandler.js";

const SESSION_TTL_HOURS = 12;

export const toPublicSalesUser = (row) => ({
  id: row.id,
  name: row.name,
  email: row.email,
  role: row.role,
  isActive: row.is_active,
});

export const temporaryPassword = () => {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  return Array.from({ length: 10 }, () => alphabet[randomInt(alphabet.length)]).join("");
};

export const passwordRecord = createPasswordRecord;

export const loginSalesUser = async (email, password) => {
  const result = await query("SELECT * FROM sales_users WHERE email = $1", [String(email || "").trim().toLowerCase()]);
  const row = result.rows[0];

  if (!row || !row.is_active || !verifyPassword(String(password || ""), row.password_salt, row.password_hash)) {
    return null;
  }

  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_HOURS * 60 * 60 * 1000);

  await query("INSERT INTO sales_sessions (token, sales_user_id, expires_at) VALUES ($1, $2, $3)", [
    token,
    row.id,
    expiresAt.toISOString(),
  ]);

  return { token, user: toPublicSalesUser(row), expiresAt: expiresAt.toISOString() };
};

export const logoutSalesUser = (token) => query("DELETE FROM sales_sessions WHERE token = $1", [token]);

const readToken = (req) => {
  const header = req.get("authorization") || "";
  return header.startsWith("Bearer ") ? header.slice(7).trim() : "";
};

export const requireSalesUser = asyncHandler(async (req, res, next) => {
  const token = readToken(req);

  if (token) {
    const result = await query(
      `SELECT sales_users.*, sales_sessions.expires_at
         FROM sales_sessions
         JOIN sales_users ON sales_users.id = sales_sessions.sales_user_id
        WHERE sales_sessions.token = $1`,
      [token]
    );
    const row = result.rows[0];

    if (row && row.is_active && new Date(row.expires_at) > new Date()) {
      req.salesUser = toPublicSalesUser(row);
      req.salesToken = token;
      return next();
    }

    if (row) await logoutSalesUser(token);
  }

  res.status(401).json({ error: "Please sign in to the sales dashboard." });
});

export const requireSalesManager = (req, res, next) => {
  if (req.salesUser?.role === "manager") return next();
  res.status(403).json({ error: "Only a sales manager can do this." });
};

/* ---------- the first manager, from the environment ---------- */

const MIN_PASSWORD_LENGTH = 10;

// Creates the first sales manager from SALES_ADMIN_EMAIL / SALES_ADMIN_PASSWORD
// (optional SALES_ADMIN_NAME). An existing account with that email is left as it is.
export const seedSalesManager = async ({ log = console.log } = {}) => {
  const email = String(process.env.SALES_ADMIN_EMAIL || "").trim().toLowerCase();
  const password = String(process.env.SALES_ADMIN_PASSWORD || "");
  const name = String(process.env.SALES_ADMIN_NAME || "Sales Manager").trim();

  if (!email || !password) return { created: false };

  // An email, or a plain username such as "sales".
  if (!/^([^\s@]+@[^\s@]+\.[^\s@]+|[a-z0-9._-]{3,60})$/.test(email)) throw new Error("SALES_ADMIN_EMAIL must be an email address or a username.");
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`SALES_ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }

  const { salt, hash } = createPasswordRecord(password);
  const result = await query(
    `INSERT INTO sales_users (name, email, password_hash, password_salt, role)
     VALUES ($1, $2, $3, $4, 'manager')
     ON CONFLICT (email) DO NOTHING
     RETURNING id`,
    [name, email, hash, salt]
  );

  if (result.rows.length) log(`Created sales manager ${email}.`);
  return { created: result.rows.length > 0 };
};
