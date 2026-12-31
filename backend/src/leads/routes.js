// src/leads/routes.js
//
// /api/public/demo  — the public "Book a free demo" page (no sign-in).
// /api/sales        — the YazhSey sales team's Demo Leads dashboard.

import { Router } from "express";

import { asyncHandler } from "../util/asyncHandler.js";
import { loginRateLimit, recordLoginFailure, recordLoginSuccess } from "../superadmin/rateLimit.js";
import * as v from "../superadmin/validate.js";
import * as leads from "./leadRepository.js";
import { loginSalesUser, logoutSalesUser, requireSalesManager, requireSalesUser } from "./salesAuth.js";

/* ---------- a small per-address limit for the public form ---------- */

const hits = new Map(); // key -> { count, resetAt }

const limit = (name, max, windowMs) => (req, res, next) => {
  const key = `${name}:${req.ip || req.socket?.remoteAddress || "unknown"}`;
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.resetAt <= now) {
    hits.set(key, { count: 1, resetAt: now + windowMs });
    return next();
  }
  entry.count += 1;
  if (entry.count > max) {
    res.set("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
    return res.status(429).json({ error: "Too many requests. Please try again in a little while." });
  }
  next();
};

setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key);
}, 15 * 60 * 1000).unref();

/* ---------- public ---------- */

export const publicDemoRouter = Router();

publicDemoRouter.post(
  "/requests",
  limit("submit", 8, 60 * 60 * 1000),
  asyncHandler(async (req, res) => res.status(201).json(await leads.submitDemoRequest(req.body || {}, { ip: req.ip })))
);

publicDemoRouter.post(
  "/resend",
  limit("resend", 10, 60 * 60 * 1000),
  asyncHandler(async (req, res) => res.json(await leads.resendVerification(req.body || {})))
);

publicDemoRouter.post(
  "/verify",
  limit("verify", 30, 60 * 60 * 1000),
  asyncHandler(async (req, res) => res.json(await leads.verifyDemoRequest(req.body || {})))
);

/* ---------- sales team ---------- */

export const salesRouter = Router();

salesRouter.post(
  "/auth/login",
  loginRateLimit,
  asyncHandler(async (req, res) => {
    // A username (such as "sales") or an email.
    const email = v.text(req.body?.email, "Username or email", { required: true, max: 254 });
    const password = v.text(req.body?.password, "Password", { required: true, max: 200 });
    const session = await loginSalesUser(email, password);
    if (!session) {
      recordLoginFailure(req);
      return res.status(401).json({ error: "Invalid username or password." });
    }
    recordLoginSuccess(req);
    res.json(session);
  })
);

salesRouter.use(requireSalesUser);

salesRouter.post(
  "/auth/logout",
  asyncHandler(async (req, res) => {
    await logoutSalesUser(req.salesToken);
    res.status(204).send();
  })
);

salesRouter.get("/auth/me", (req, res) => res.json({ user: req.salesUser }));

const leadId = (req) => v.id(req.params.id, "Lead id");

salesRouter.get("/summary", asyncHandler(async (req, res) => res.json(await leads.getSummary(req.salesUser))));
salesRouter.get("/leads", asyncHandler(async (req, res) => res.json(await leads.listLeads(req.query, req.salesUser))));

salesRouter.get(
  "/leads/export",
  asyncHandler(async (req, res) => {
    const csv = await leads.exportLeadsCsv(req.query, req.salesUser);
    const day = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
    res.set("Content-Type", "text/csv; charset=utf-8");
    res.set("Content-Disposition", `attachment; filename="nidhipay-demo-leads-${day}.csv"`);
    res.send(csv);
  })
);

salesRouter.get("/leads/:id", asyncHandler(async (req, res) => res.json(await leads.getLead(leadId(req), req.salesUser))));
salesRouter.post("/leads/:id/claim", asyncHandler(async (req, res) => res.json(await leads.claimLead(leadId(req), req.salesUser))));
salesRouter.patch("/leads/:id", asyncHandler(async (req, res) => res.json(await leads.updateLead(leadId(req), req.body || {}, req.salesUser))));
salesRouter.post("/leads/:id/create-demo", asyncHandler(async (req, res) => res.json(await leads.retryDemo(leadId(req), req.salesUser))));
salesRouter.post("/leads/:id/resend-verification", asyncHandler(async (req, res) => res.json(await leads.resendForLead(leadId(req), req.salesUser))));

salesRouter.get("/team", asyncHandler(async (req, res) => res.json(await leads.listTeam())));
salesRouter.get("/team/stats", requireSalesManager, asyncHandler(async (req, res) => res.json(await leads.getTeamStats())));
salesRouter.post("/team", requireSalesManager, asyncHandler(async (req, res) => res.status(201).json(await leads.createSalesUser(req.body || {}))));
salesRouter.patch(
  "/team/:id",
  requireSalesManager,
  asyncHandler(async (req, res) => res.json(await leads.updateSalesUser(v.id(req.params.id), req.body || {}, req.salesUser)))
);
salesRouter.post(
  "/team/:id/reset-password",
  requireSalesManager,
  asyncHandler(async (req, res) => res.json(await leads.resetSalesPassword(v.id(req.params.id))))
);
