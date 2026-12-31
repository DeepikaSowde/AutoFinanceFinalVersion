// src/leads/leadRepository.js
//
// Demo leads: the public "Book a free demo" form (from Facebook / Google
// ads), email verification, the automatic 30-day demo login, and the sales
// team's follow-up (status, assignee, follow-up date, notes).

import { createHash, randomBytes } from "node:crypto";

import { query } from "../db/connection.js";
import { brandedEmail, escapeHtml, sendEmail } from "../services/email.js";
import { createDemoTenant, DEMO_DAYS } from "../superadmin/demoTenant.js";
import * as v from "../superadmin/validate.js";
import { passwordRecord, temporaryPassword, toPublicSalesUser } from "./salesAuth.js";

export const STATUSES = ["new", "called", "demo_given", "follow_up", "won", "lost"];
export const STATUS_LABELS = {
  new: "New",
  called: "Called",
  demo_given: "Demo given",
  follow_up: "Follow-up",
  won: "Won",
  lost: "Lost",
};
export const SOURCES = ["facebook", "google", "direct", "other"];
export const VEHICLE_TYPES = ["two_wheeler", "three_wheeler", "four_wheeler", "commercial"];

const VERIFY_HOURS = 24;
const RESEND_COOLDOWN_SECONDS = 60;
const MAX_VERIFY_EMAILS = 6;

const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.yazhsey.autofinance";
const demoSiteUrl = () => (process.env.DEMO_SITE_URL || "https://demo.yazhsey.in").replace(/\/+$/, "");
const appUrl = () => (process.env.APP_URL || "https://auto-finance-final-version.vercel.app").replace(/\/+$/, "");

const hashToken = (token) => createHash("sha256").update(String(token)).digest("hex");

/* ---------- input ---------- */

// 10-digit Indian mobile; accepts +91 / 0 prefixes and spaces.
const mobile = (value) => {
  const digits = v.text(value, "Mobile number", { required: true, max: 20 }).replace(/[\s()-]/g, "");
  const clean = digits.replace(/^(\+?91)(?=\d{10}$)/, "").replace(/^0(?=\d{10}$)/, "");
  if (!/^[6-9]\d{9}$/.test(clean)) throw v.badRequest("Enter a valid 10-digit mobile number.");
  return clean;
};

const normaliseSource = (value, utm = {}) => {
  const raw = String(value || utm.utm_source || "").trim().toLowerCase();
  if (/^(facebook|fb|instagram|ig|meta)/.test(raw) || utm.fbclid) return "facebook";
  if (/^(google|adwords|gads)/.test(raw) || utm.gclid) return "google";
  if (!raw || raw === "direct") return "direct";
  return "other";
};

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid", "referrer"];

const cleanUtm = (utm) => {
  const out = {};
  if (utm && typeof utm === "object") {
    for (const key of UTM_KEYS) {
      if (utm[key]) out[key] = String(utm[key]).slice(0, 300);
    }
  }
  return out;
};

// Extra answers from the nidhipay.app form. All optional: other forms don't send them.
const DETAIL_LIMITS = { preferredTime: 60, currentManagement: 80, businessType: 80, hearAbout: 80, message: 2000 };

const cleanDetails = (details) => {
  const out = {};
  if (!details || typeof details !== "object") return out;
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(details.preferredDate || ""))) out.preferredDate = details.preferredDate;
  for (const [key, max] of Object.entries(DETAIL_LIMITS)) {
    const value = typeof details[key] === "string" ? details[key].trim().slice(0, max) : "";
    if (value) out[key] = value;
  }
  return out;
};

/* ---------- mapping ---------- */

const iso = (value) => (value ? new Date(value).toISOString() : null);

const mapLead = (row) => ({
  id: row.id,
  code: `LD-${String(row.id).padStart(4, "0")}`,
  name: row.name,
  company: row.company,
  mobile: row.mobile,
  email: row.email,
  city: row.city,
  vehicleTypes: row.vehicle_types || [],
  details: row.details || {},
  source: row.source,
  utm: row.utm || {},
  status: row.status,
  emailVerified: Boolean(row.email_verified_at),
  emailVerifiedAt: iso(row.email_verified_at),
  callbackOnly: row.callback_only,
  demo: {
    created: Boolean(row.tenant_id),
    tenantId: row.tenant_id,
    username: row.demo_username,
    createdAt: row.tenant_id ? iso(row.demo_created_at) : null,
    validUntil: row.tenant_valid_until ? String(row.tenant_valid_until instanceof Date ? row.tenant_valid_until.toISOString() : row.tenant_valid_until).slice(0, 10) : null,
    tenantStatus: row.tenant_status || null,
    error: row.demo_error,
  },
  assignedTo: row.assigned_to ? { id: row.assigned_to, name: row.assigned_name } : null,
  nextFollowUp: iso(row.next_follow_up),
  createdAt: iso(row.created_at),
  lastSubmittedAt: iso(row.last_submitted_at),
  submitCount: row.submit_count,
  updatedAt: iso(row.updated_at),
});

const LEAD_SELECT = `
  SELECT demo_requests.*, sales_users.name AS assigned_name,
         tenants.valid_until AS tenant_valid_until, tenants.status AS tenant_status
    FROM demo_requests
    LEFT JOIN sales_users ON sales_users.id = demo_requests.assigned_to
    LEFT JOIN tenants ON tenants.id = demo_requests.tenant_id`;

const addEvent = (leadId, kind, body = "", salesUserId = null) =>
  query("INSERT INTO demo_request_events (demo_request_id, sales_user_id, kind, body) VALUES ($1, $2, $3, $4)", [
    leadId,
    salesUserId,
    kind,
    body,
  ]);

/* ---------- emails ---------- */

const sendVerificationEmail = async (lead, token) => {
  const link = `${demoSiteUrl()}/demo/verify?token=${encodeURIComponent(token)}`;
  const first = escapeHtml(lead.name.split(/\s+/)[0]);
  await sendEmail({
    to: lead.email,
    toName: lead.name,
    subject: "Verify your email to start your NidhiPay demo",
    html: brandedEmail({
      heading: `Hi ${first},`,
      paragraphs: [
        "Thanks for your interest in NidhiPay, the vehicle finance software from YazhSey Technologies.",
        `Click the button below to verify your email. Your free ${DEMO_DAYS}-day demo login will be sent to you straight after.`,
      ],
      button: { href: link, label: "Verify my email" },
      after: `<p style="margin:0;font-size:12px;color:#8a9a94">This link works for ${VERIFY_HOURS} hours. If you didn't ask for a demo, you can ignore this email.</p>`,
    }),
    text: `Hi ${lead.name},\n\nVerify your email to start your free NidhiPay demo:\n${link}\n\nThis link works for ${VERIFY_HOURS} hours.`,
  });
};

const sendDemoLoginEmail = async (lead, { username, password, validUntil }) => {
  const rows = [
    ["Web", `<a href="${escapeHtml(appUrl())}" style="color:#006052">${escapeHtml(appUrl().replace(/^https?:\/\//, ""))}</a>`],
    ["Username", escapeHtml(username)],
    ["Password", escapeHtml(password)],
    ["Valid till", escapeHtml(validUntil)],
    ["Mobile app", `<a href="${PLAY_STORE_URL}" style="color:#006052">NidhiPay on Google Play</a>`],
  ];
  const table = `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;background:#f2f8f5;border:1px dashed #a7d4c3;border-radius:10px;padding:10px 14px;font-size:14px">
${rows.map(([k, val]) => `<tr><td style="padding:4px 0;color:#5b6b65">${k}</td><td style="padding:4px 0;text-align:right;font-weight:bold">${val}</td></tr>`).join("")}
</table>`;

  await sendEmail({
    to: lead.email,
    toName: lead.name,
    subject: "Your NidhiPay demo login is ready",
    html: brandedEmail({
      heading: `Welcome, ${escapeHtml(lead.name.split(/\s+/)[0])}!`,
      paragraphs: [
        `Your ${DEMO_DAYS}-day NidhiPay demo for <b>${escapeHtml(lead.company)}</b> is ready. It has sample customers, loans and collections so you can try everything.`,
      ],
      after: `${table}
<p style="margin:20px 0"><a href="${escapeHtml(appUrl())}" style="background:#006052;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:bold;display:inline-block">Open NidhiPay</a></p>
<p style="margin:0;font-size:12px;color:#8a9a94">Keep this email safe. Our team will call you soon to show you around.</p>`,
    }),
    text: `Your NidhiPay demo is ready.\n\nWeb: ${appUrl()}\nUsername: ${username}\nPassword: ${password}\nValid till: ${validUntil}\nMobile app: ${PLAY_STORE_URL}\n`,
  });
};

/* ---------- public: submit, resend, verify ---------- */

const issueVerification = async (lead) => {
  const token = randomBytes(32).toString("base64url");
  await query(
    `UPDATE demo_requests
        SET verify_token_hash = $2,
            verify_expires_at = now() + ($3 || ' hours')::interval,
            verify_sent_at = now(),
            verify_send_count = verify_send_count + 1,
            updated_at = now()
      WHERE id = $1`,
    [lead.id, hashToken(token), String(VERIFY_HOURS)]
  );
  try {
    await sendVerificationEmail(lead, token);
    return true;
  } catch (error) {
    console.error("Verification email failed:", error.message);
    await addEvent(lead.id, "email_failed", "Verification email could not be sent.");
    return false;
  }
};

export const submitDemoRequest = async (input, { ip } = {}) => {
  // A hidden field people never fill: bots that do get a normal-looking answer.
  if (input.website) return { status: "sent", email: String(input.email || "") };

  const name = v.text(input.name, "Your name", { required: true, max: 120 });
  const company = v.text(input.company, "Company name", { required: true, max: 180 });
  const phone = mobile(input.mobile);
  const email = v.email(input.email, "Email", { required: true });
  const city = v.text(input.city, "City", { required: true, max: 80 });
  const vehicleTypes = [...new Set((Array.isArray(input.vehicleTypes) ? input.vehicleTypes : []).filter((t) => VEHICLE_TYPES.includes(t)))];
  if (input.consent !== true) throw v.badRequest("Please agree to be contacted about your demo.");
  const utm = cleanUtm(input.utm);
  const source = normaliseSource(input.source, utm);
  const details = cleanDetails(input.details);
  // The nidhipay.app form only asks for a call: no verification email is sent.
  const callback = input.callback === true;

  const existing = (
    await query("SELECT * FROM demo_requests WHERE lower(email) = $1 ORDER BY id DESC LIMIT 1", [email])
  ).rows[0];

  if (existing?.email_verified_at) {
    // The verified name and number stay; what was typed this time is in the history.
    await query(
      `UPDATE demo_requests
          SET details = CASE WHEN $2::jsonb = '{}'::jsonb THEN details ELSE $2::jsonb END,
              callback_only = callback_only OR $3,
              last_submitted_at = now(), submit_count = submit_count + 1, updated_at = now()
        WHERE id = $1`,
      [existing.id, JSON.stringify(details), callback]
    );
    await addEvent(existing.id, "resubmitted", `Filled the demo form again (${name}, ${company}, ${phone}, ${city}).`);
    return { status: callback ? "received" : "already_verified", email };
  }

  let lead;
  if (existing) {
    lead = (
      await query(
        `UPDATE demo_requests
            SET name = $2, company = $3, mobile = $4, city = $5, vehicle_types = $6,
                details = CASE WHEN $7::jsonb = '{}'::jsonb THEN details ELSE $7::jsonb END,
                callback_only = callback_only OR $8,
                last_submitted_at = now(), submit_count = submit_count + 1, updated_at = now()
          WHERE id = $1 RETURNING *`,
        [existing.id, name, company, phone, city, vehicleTypes, JSON.stringify(details), callback]
      )
    ).rows[0];
    await addEvent(lead.id, "resubmitted", `Filled the demo form again (${name}, ${company}, ${phone}, ${city}).`);
    if (callback) return { status: "received", email };
    const recentlySent = existing.verify_sent_at && Date.now() - new Date(existing.verify_sent_at).getTime() < RESEND_COOLDOWN_SECONDS * 1000;
    if (recentlySent || existing.verify_send_count >= MAX_VERIFY_EMAILS) return { status: "sent", email };
  } else {
    lead = (
      await query(
        `INSERT INTO demo_requests (name, company, mobile, email, city, vehicle_types, source, utm, ip, details, callback_only)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
        [name, company, phone, email, city, vehicleTypes, source, JSON.stringify(utm), ip || null, JSON.stringify(details), callback]
      )
    ).rows[0];
    await addEvent(lead.id, "created", `Demo form filled (${STATUS_SOURCE_LABEL[source]}).`);
  }

  if (callback) return { status: "received", email };

  const sent = await issueVerification(lead);
  return { status: sent ? "sent" : "email_failed", email };
};

const STATUS_SOURCE_LABEL = { facebook: "Facebook", google: "Google", direct: "Direct", other: "Other" };

// Always answers the same way, so the page can't be used to find who signed up.
export const resendVerification = async (input) => {
  const email = v.email(input.email, "Email", { required: true });
  const lead = (
    await query(
      "SELECT * FROM demo_requests WHERE lower(email) = $1 AND email_verified_at IS NULL ORDER BY id DESC LIMIT 1",
      [email]
    )
  ).rows[0];

  if (lead) {
    const waited = !lead.verify_sent_at || Date.now() - new Date(lead.verify_sent_at).getTime() >= RESEND_COOLDOWN_SECONDS * 1000;
    if (waited && lead.verify_send_count < MAX_VERIFY_EMAILS) await issueVerification(lead);
  }

  return { ok: true, retryAfterSeconds: RESEND_COOLDOWN_SECONDS };
};

// Creates the lender demo for a verified lead and emails the login. Safe to
// call twice: only one call claims the lead.
export const createDemoForLead = async (leadId, salesUserId = null) => {
  const claimed = (
    await query(
      `UPDATE demo_requests SET demo_created_at = now(), demo_error = NULL, updated_at = now()
        WHERE id = $1 AND tenant_id IS NULL AND email_verified_at IS NOT NULL
          AND (demo_created_at IS NULL OR demo_error IS NOT NULL)
        RETURNING *`,
      [leadId]
    )
  ).rows[0];
  if (!claimed) return { created: false, reason: "already" };

  try {
    const taken = (await query("SELECT 1 FROM users WHERE username = $1", [claimed.email])).rows.length > 0;
    const [local, domain] = claimed.email.split("@");
    const username = taken ? `${local}.demo${claimed.id}@${domain}` : claimed.email;

    const result = await createDemoTenant(
      { name: claimed.company, ownerName: claimed.name, phone: claimed.mobile, email: claimed.email, username },
      { id: null }
    );
    const validUntil = String(result.tenant.validUntil || "").slice(0, 10);

    await query(
      "UPDATE demo_requests SET tenant_id = $2, demo_username = $3, demo_error = NULL, updated_at = now() WHERE id = $1",
      [claimed.id, result.tenant.id, result.admin.user.username]
    );
    await addEvent(claimed.id, "demo_created", `${DEMO_DAYS}-day demo login created (valid till ${validUntil}).`, salesUserId);

    try {
      await sendDemoLoginEmail(claimed, { username: result.admin.user.username, password: result.admin.temporaryPassword, validUntil });
      await addEvent(claimed.id, "email_sent", "Demo login emailed.", salesUserId);
    } catch (error) {
      console.error("Demo login email failed:", error.message);
      await addEvent(claimed.id, "email_failed", "Demo login email could not be sent. Reset the password from Super Admin and share it.", salesUserId);
    }

    return { created: true };
  } catch (error) {
    console.error("Demo creation failed:", error);
    await query("UPDATE demo_requests SET demo_error = $2, updated_at = now() WHERE id = $1", [
      claimed.id,
      String(error.message || "Demo could not be created.").slice(0, 300),
    ]);
    await addEvent(claimed.id, "demo_failed", `Demo login could not be created: ${error.message}`, salesUserId);
    return { created: false, reason: "failed" };
  }
};

export const verifyDemoRequest = async (input) => {
  const token = v.text(input.token, "Link", { required: true, max: 200 });
  const hash = hashToken(token);

  const verified = (
    await query(
      `UPDATE demo_requests SET email_verified_at = now(), updated_at = now()
        WHERE verify_token_hash = $1 AND email_verified_at IS NULL AND verify_expires_at > now()
        RETURNING *`,
      [hash]
    )
  ).rows[0];

  if (!verified) {
    const row = (await query("SELECT * FROM demo_requests WHERE verify_token_hash = $1", [hash])).rows[0];
    if (row?.email_verified_at) return { status: "already_verified", email: row.email };
    if (row) throw Object.assign(new Error("This link has expired. Ask for a new one below."), { statusCode: 410, code: "LINK_EXPIRED" });
    throw Object.assign(new Error("This link is not valid. Please use the latest email we sent you."), { statusCode: 404, code: "LINK_INVALID" });
  }

  await addEvent(verified.id, "verified", "Email verified.");
  const demo = await createDemoForLead(verified.id);
  return { status: "verified", email: verified.email, demoCreated: demo.created };
};

/* ---------- sales: list, summary, detail, update ---------- */

const IST_TODAY = "(now() AT TIME ZONE 'Asia/Kolkata')::date";
const IST_DATE = (column) => `(${column} AT TIME ZONE 'Asia/Kolkata')::date`;
const IST_MONTH_START = "date_trunc('month', now() AT TIME ZONE 'Asia/Kolkata')::date";

// A manager sees every lead. A salesperson sees their own leads plus the
// unassigned ones still waiting to be picked up.
const isManager = (me) => me?.role === "manager";
const canSee = (row, me) => isManager(me) || row.assigned_to == null || row.assigned_to === me?.id;

const buildFilters = (filters, me) => {
  const where = [];
  const params = [];
  const add = (sql, value) => {
    params.push(value);
    where.push(sql.replaceAll("?", `$${params.length}`));
  };

  if (!isManager(me)) add("(demo_requests.assigned_to = ? OR demo_requests.assigned_to IS NULL)", me.id);

  const search = String(filters.search || "").trim();
  if (search) {
    add(
      "(demo_requests.name ILIKE ? OR demo_requests.company ILIKE ? OR demo_requests.mobile ILIKE ? OR demo_requests.email ILIKE ? OR demo_requests.city ILIKE ?)",
      `%${search.replace(/[%_\\]/g, (c) => `\\${c}`)}%`
    );
  }
  if (filters.status && STATUSES.includes(filters.status)) add("demo_requests.status = ?", filters.status);
  if (filters.source && SOURCES.includes(filters.source)) add("demo_requests.source = ?", filters.source);
  if (filters.verified === "yes") where.push("demo_requests.email_verified_at IS NOT NULL");
  if (filters.verified === "no") where.push("demo_requests.email_verified_at IS NULL");
  if (filters.assigned === "me") add("demo_requests.assigned_to = ?", me.id);
  else if (filters.assigned === "none") where.push("demo_requests.assigned_to IS NULL");
  else if (/^\d+$/.test(String(filters.assigned || ""))) add("demo_requests.assigned_to = ?", Number(filters.assigned));
  if (filters.due === "today") {
    where.push(`demo_requests.next_follow_up IS NOT NULL AND ${IST_DATE("demo_requests.next_follow_up")} <= ${IST_TODAY}`);
    where.push("demo_requests.status NOT IN ('won', 'lost')");
  }
  // By the latest time the form was filled, so a lead who comes back is seen.
  if (filters.period === "today") where.push(`${IST_DATE("demo_requests.last_submitted_at")} = ${IST_TODAY}`);
  if (filters.period === "week") where.push(`${IST_DATE("demo_requests.last_submitted_at")} > ${IST_TODAY} - 7`);
  if (filters.period === "30days") where.push(`${IST_DATE("demo_requests.last_submitted_at")} > ${IST_TODAY} - 30`);
  if (filters.period === "month") where.push(`${IST_DATE("demo_requests.last_submitted_at")} >= ${IST_MONTH_START}`);

  return { where: where.length ? `WHERE ${where.join(" AND ")}` : "", params };
};

export const listLeads = async (filters = {}, me) => {
  const page = Math.max(1, Number.parseInt(filters.page, 10) || 1);
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(filters.pageSize, 10) || 25));
  const { where, params } = buildFilters(filters, me);

  const total = (await query(`SELECT COUNT(*)::int AS n FROM demo_requests ${where}`, params)).rows[0].n;
  // Follow-ups due first in the "due" view; otherwise newest first.
  const order =
    filters.due === "today" ? "demo_requests.next_follow_up ASC" : "demo_requests.last_submitted_at DESC, demo_requests.id DESC";
  const rows = (
    await query(`${LEAD_SELECT} ${where} ORDER BY ${order} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`, [
      ...params,
      pageSize,
      (page - 1) * pageSize,
    ])
  ).rows;

  return { items: rows.map(mapLead), total, page, pageSize };
};

export const getSummary = async (me) => {
  // Same visibility as the list: a salesperson's cards count only what they can see.
  const scoped = !isManager(me);
  const scope = scoped ? "WHERE (assigned_to = $1 OR assigned_to IS NULL)" : "";
  const scopeAnd = (n) => (scoped ? `AND (assigned_to = $${n} OR assigned_to IS NULL)` : "");
  const eventScope = (n) =>
    scoped ? `AND demo_request_id IN (SELECT id FROM demo_requests WHERE assigned_to = $${n} OR assigned_to IS NULL)` : "";
  const scopeParams = scoped ? [me.id] : [];
  const row = (
    await query(`
      SELECT
        COUNT(*) FILTER (WHERE ${IST_DATE("created_at")} = ${IST_TODAY})::int AS new_today,
        COUNT(*) FILTER (WHERE ${IST_DATE("created_at")} = ${IST_TODAY} - 1)::int AS new_yesterday,
        COUNT(*) FILTER (WHERE ${IST_DATE("created_at")} >= ${IST_MONTH_START})::int AS signups_month,
        COUNT(*) FILTER (WHERE email_verified_at IS NOT NULL AND ${IST_DATE("created_at")} >= ${IST_MONTH_START})::int AS verified_month,
        COUNT(*) FILTER (WHERE status IN ('demo_given', 'follow_up', 'won') AND ${IST_DATE("created_at")} >= ${IST_MONTH_START})::int AS demo_month,
        COUNT(*) FILTER (WHERE status = 'won' AND ${IST_DATE("created_at")} >= ${IST_MONTH_START})::int AS won_month,
        COUNT(*) FILTER (WHERE next_follow_up IS NOT NULL AND ${IST_DATE("next_follow_up")} <= ${IST_TODAY} AND status NOT IN ('won', 'lost'))::int AS follow_ups_due,
        COUNT(*) FILTER (WHERE status = 'new' AND email_verified_at IS NOT NULL)::int AS new_open
      FROM demo_requests ${scope}`, scopeParams)
  ).rows[0];

  // One number per IST day, oldest first. `extra` narrows the rows (it may use $1).
  const daily = async ({ table, column, from, to, extra = "", params = [] }) =>
    (
      await query(
        `SELECT (SELECT COUNT(*)::int FROM ${table} WHERE ${IST_DATE(column)} = d::date ${extra}) AS n
           FROM generate_series(${from}, ${to}, interval '1 day') AS d ORDER BY d`,
        params
      )
    ).rows.map((r) => r.n);
  const LAST_7 = { from: `${IST_TODAY} - 6`, to: IST_TODAY };
  const statusChange = (status) => ({
    table: "demo_request_events",
    column: "created_at",
    ...LAST_7,
    extra: `AND kind = 'status' AND body LIKE $1 ${eventScope(2)}`,
    params: [`%→ ${STATUS_LABELS[status]}`, ...scopeParams],
  });
  const leadsDaily = (column, more = {}) => ({ table: "demo_requests", column, ...LAST_7, ...more, extra: `${more.extra || ""} ${scopeAnd(1)}`, params: scopeParams });
  const [newDays, verifiedDays, demoDays, wonDays, followUpDays] = await Promise.all([
    daily(leadsDaily("created_at")),
    daily(leadsDaily("email_verified_at")),
    daily(statusChange("demo_given")),
    daily(statusChange("won")),
    // Follow-ups look ahead: today and the next 6 days.
    daily(leadsDaily("next_follow_up", { from: IST_TODAY, to: `${IST_TODAY} + 6`, extra: "AND status NOT IN ('won', 'lost')" })),
  ]);

  return {
    trends: { newLeads: newDays, verified: verifiedDays, demoGiven: demoDays, won: wonDays, followUps: followUpDays },
    newToday: row.new_today,
    newYesterday: row.new_yesterday,
    signupsMonth: row.signups_month,
    verifiedMonth: row.verified_month,
    demoGivenMonth: row.demo_month,
    wonMonth: row.won_month,
    followUpsDue: row.follow_ups_due,
    newOpen: row.new_open,
  };
};

// `me` given → a salesperson may only open their own or unassigned leads.
const getLeadRow = async (id, me) => {
  const row = (await query(`${LEAD_SELECT} WHERE demo_requests.id = $1`, [id])).rows[0];
  if (!row) throw v.notFound("Lead not found.");
  if (me && !canSee(row, me)) {
    throw Object.assign(new Error(`This lead belongs to ${row.assigned_name || "another salesperson"}.`), { statusCode: 403 });
  }
  return row;
};

// A salesperson picks up an unassigned lead. Only one person can win: the
// UPDATE succeeds only while the lead is still unassigned.
const pickUp = async (row, me) => {
  if (isManager(me) || row.assigned_to != null) return false;
  const taken = (
    await query("UPDATE demo_requests SET assigned_to = $2, updated_at = now() WHERE id = $1 AND assigned_to IS NULL RETURNING id", [row.id, me.id])
  ).rows[0];
  if (!taken) {
    const now = (await query(`${LEAD_SELECT} WHERE demo_requests.id = $1`, [row.id])).rows[0];
    throw v.conflict(`${now?.assigned_name || "Another salesperson"} has just taken this lead.`);
  }
  await addEvent(row.id, "assigned", `Picked up by ${me.name}`, me.id);
  return true;
};

// Call / WhatsApp on an unassigned lead makes it yours.
export const claimLead = async (id, me) => {
  const row = await getLeadRow(id, me);
  await pickUp(row, me);
  return getLead(id, me);
};

export const getLead = async (id, me) => {
  const lead = mapLead(await getLeadRow(id, me));
  const events = (
    await query(
      `SELECT demo_request_events.*, sales_users.name AS by_name
         FROM demo_request_events
         LEFT JOIN sales_users ON sales_users.id = demo_request_events.sales_user_id
        WHERE demo_request_id = $1
        ORDER BY demo_request_events.created_at DESC, demo_request_events.id DESC`,
      [id]
    )
  ).rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    body: row.body,
    by: row.sales_user_id ? { id: row.sales_user_id, name: row.by_name } : null,
    createdAt: iso(row.created_at),
  }));
  return { ...lead, events };
};

const followUpDate = (value) => {
  if (value === null || value === "") return null;
  const text = v.text(value, "Next follow-up", { max: 40 });
  const time = Date.parse(text);
  if (Number.isNaN(time)) throw v.badRequest("Next follow-up must be a date and time.");
  return new Date(time).toISOString();
};

const fmtIst = (isoText) =>
  new Date(isoText).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", hour: "numeric", minute: "2-digit" });

export const updateLead = async (id, input, me) => {
  let before = await getLeadRow(id, me);
  const sets = [];
  const params = [id];
  const events = [];

  if (!isManager(me) && input.assignedTo !== undefined && input.assignedTo !== null && input.assignedTo !== "" && Number(input.assignedTo) !== me.id) {
    throw Object.assign(new Error("Only a manager can give a lead to someone else."), { statusCode: 403 });
  }
  // A salesperson who works on an unassigned lead picks it up first.
  if (!isManager(me) && before.assigned_to == null) {
    await pickUp(before, me);
    before = await getLeadRow(id, me);
    // The form still showed "Not assigned"; don't undo the pick-up.
    if (input.assignedTo === null || input.assignedTo === "") input = { ...input, assignedTo: undefined };
  }

  if (input.status !== undefined) {
    const status = v.oneOf(input.status, "Status", STATUSES);
    if (status !== before.status) {
      params.push(status);
      sets.push(`status = $${params.length}`);
      events.push(["status", `Status: ${STATUS_LABELS[before.status]} → ${STATUS_LABELS[status]}`]);
    }
  }

  if (input.assignedTo !== undefined) {
    let assignee = null;
    if (input.assignedTo !== null && input.assignedTo !== "") {
      const assignedId = v.id(input.assignedTo, "Assigned to");
      assignee = (await query("SELECT * FROM sales_users WHERE id = $1 AND is_active", [assignedId])).rows[0];
      if (!assignee) throw v.badRequest("That salesperson is not active.");
    }
    if ((assignee?.id ?? null) !== (before.assigned_to ?? null)) {
      params.push(assignee?.id ?? null);
      sets.push(`assigned_to = $${params.length}`);
      events.push(["assigned", assignee ? `Assigned to ${assignee.name}` : "Unassigned"]);
    }
  }

  if (input.nextFollowUp !== undefined) {
    const next = followUpDate(input.nextFollowUp);
    const prev = before.next_follow_up ? new Date(before.next_follow_up).toISOString() : null;
    if (next !== prev) {
      params.push(next);
      sets.push(`next_follow_up = $${params.length}`);
      events.push(["follow_up", next ? `Next follow-up: ${fmtIst(next)}` : "Follow-up cleared"]);
    }
  }

  const note = v.text(input.note, "Note", { max: 2000 });

  if (sets.length) {
    await query(`UPDATE demo_requests SET ${sets.join(", ")}, updated_at = now() WHERE id = $1`, params);
  }
  for (const [kind, body] of events) await addEvent(id, kind, body, me.id);
  if (note) {
    await addEvent(id, "note", note, me.id);
    await query("UPDATE demo_requests SET updated_at = now() WHERE id = $1", [id]);
  }

  return getLead(id, me);
};

export const retryDemo = async (id, me) => {
  const row = await getLeadRow(id, me);
  if (!row.email_verified_at) throw v.badRequest("The client has not verified their email yet.");
  if (row.tenant_id) throw v.conflict("This lead already has a demo login.");
  await createDemoForLead(id, me.id);
  return getLead(id, me);
};

export const resendForLead = async (id, me) => {
  const row = await getLeadRow(id, me);
  if (row.email_verified_at) throw v.badRequest("This email is already verified.");
  const sent = await issueVerification(row);
  await addEvent(id, sent ? "email_sent" : "email_failed", sent ? "Verification email sent again." : "Verification email could not be sent.", me.id);
  return getLead(id, me);
};

/* ---------- export ---------- */

const csvCell = (value) => {
  let text = value === null || value === undefined ? "" : String(value);
  // Stop spreadsheet formulas in cells that came from the public form.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const exportLeadsCsv = async (filters, me) => {
  const { where, params } = buildFilters(filters, me);
  const rows = (await query(`${LEAD_SELECT} ${where} ORDER BY demo_requests.last_submitted_at DESC LIMIT 10000`, params)).rows.map(mapLead);
  const header = ["Lead", "Date", "Name", "Company", "Mobile", "Email", "City", "Vehicles", "Source", "Campaign", "Email verified", "Demo login", "Demo valid till", "Status", "Assigned to", "Next follow-up", "Preferred date", "Preferred time", "Business type", "Manages now with", "Heard about us", "Message", "Last filled", "Times filled"];
  const lines = rows.map((l) =>
    [
      l.code,
      fmtIst(l.createdAt),
      l.name,
      l.company,
      l.mobile,
      l.email,
      l.city,
      l.vehicleTypes.join(" / "),
      STATUS_SOURCE_LABEL[l.source] || l.source,
      l.utm.utm_campaign || "",
      l.emailVerified ? "Yes" : "No",
      l.demo.username || "",
      l.demo.validUntil || "",
      STATUS_LABELS[l.status],
      l.assignedTo?.name || "",
      l.nextFollowUp ? fmtIst(l.nextFollowUp) : "",
      l.details.preferredDate,
      l.details.preferredTime,
      l.details.businessType,
      l.details.currentManagement,
      l.details.hearAbout,
      l.details.message,
      fmtIst(l.lastSubmittedAt),
      l.submitCount,
    ]
      .map(csvCell)
      .join(",")
  );
  // BOM so Excel opens the file as UTF-8.
  return `﻿${[header.join(","), ...lines].join("\r\n")}\r\n`;
};

/* ---------- the sales team ---------- */

export const listTeam = async () =>
  (await query("SELECT * FROM sales_users ORDER BY is_active DESC, name ASC")).rows.map(toPublicSalesUser);

// Manager's score table: each person's leads by their current stage, plus
// follow-ups due and leads won this month. Also the unassigned pool.
export const getTeamStats = async () => {
  const counts = `
    COUNT(d.id)::int AS leads,
    COUNT(d.id) FILTER (WHERE d.status = 'new')::int AS new,
    COUNT(d.id) FILTER (WHERE d.status = 'called')::int AS called,
    COUNT(d.id) FILTER (WHERE d.status = 'demo_given')::int AS demo_given,
    COUNT(d.id) FILTER (WHERE d.status = 'follow_up')::int AS follow_up,
    COUNT(d.id) FILTER (WHERE d.status = 'won')::int AS won,
    COUNT(d.id) FILTER (WHERE d.status = 'lost')::int AS lost,
    COUNT(d.id) FILTER (WHERE d.next_follow_up IS NOT NULL AND ${IST_DATE("d.next_follow_up")} <= ${IST_TODAY}
                          AND d.status NOT IN ('won', 'lost'))::int AS due,
    COUNT(d.id) FILTER (WHERE d.status = 'won' AND EXISTS (
      SELECT 1 FROM demo_request_events e
       WHERE e.demo_request_id = d.id AND e.kind = 'status' AND e.body LIKE '%→ Won'
         AND ${IST_DATE("e.created_at")} >= ${IST_MONTH_START}))::int AS won_month`;
  const pick = (r) => ({
    leads: r.leads, new: r.new, called: r.called, demoGiven: r.demo_given, followUp: r.follow_up,
    won: r.won, lost: r.lost, due: r.due, wonMonth: r.won_month,
  });
  const people = (
    await query(`SELECT u.id, u.name, u.role, u.is_active, ${counts}
                   FROM sales_users u LEFT JOIN demo_requests d ON d.assigned_to = u.id
                  GROUP BY u.id ORDER BY u.is_active DESC, COUNT(d.id) FILTER (WHERE d.status = 'won') DESC, u.name ASC`)
  ).rows.map((r) => ({ id: r.id, name: r.name, role: r.role, isActive: r.is_active, ...pick(r) }));
  const pool = (
    await query(`SELECT ${counts} FROM demo_requests d WHERE d.assigned_to IS NULL AND d.status NOT IN ('won', 'lost')`)
  ).rows[0];
  return { people, unassigned: pick(pool) };
};

export const createSalesUser = async (input) => {
  const name = v.text(input.name, "Name", { required: true, max: 120 });
  const email = v.email(input.email, "Email", { required: true });
  const role = input.role ? v.oneOf(input.role, "Role", ["manager", "sales"]) : "sales";
  const password = temporaryPassword();
  const { salt, hash } = passwordRecord(password);

  const row = (
    await query(
      `INSERT INTO sales_users (name, email, password_hash, password_salt, role)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO NOTHING RETURNING *`,
      [name, email, hash, salt, role]
    )
  ).rows[0];
  if (!row) throw v.conflict("A salesperson with this email already exists.");

  return { user: toPublicSalesUser(row), temporaryPassword: password };
};

export const updateSalesUser = async (id, input, me) => {
  const row = (await query("SELECT * FROM sales_users WHERE id = $1", [id])).rows[0];
  if (!row) throw v.notFound("Salesperson not found.");

  const changes = {};
  if (input.name !== undefined) changes.name = v.text(input.name, "Name", { required: true, max: 120 });
  if (input.role !== undefined) changes.role = v.oneOf(input.role, "Role", ["manager", "sales"]);
  if (input.isActive !== undefined) changes.is_active = input.isActive === true;
  if (id === me.id && (changes.is_active === false || changes.role === "sales")) {
    throw v.badRequest("You can't remove your own manager access.");
  }
  const columns = Object.keys(changes);
  if (!columns.length) throw v.badRequest("Nothing to update.");

  const updated = (
    await query(
      `UPDATE sales_users SET ${columns.map((c, i) => `${c} = $${i + 2}`).join(", ")} WHERE id = $1 RETURNING *`,
      [id, ...columns.map((c) => changes[c])]
    )
  ).rows[0];
  if (changes.is_active === false) await query("DELETE FROM sales_sessions WHERE sales_user_id = $1", [id]);
  return toPublicSalesUser(updated);
};

export const resetSalesPassword = async (id) => {
  const row = (await query("SELECT * FROM sales_users WHERE id = $1", [id])).rows[0];
  if (!row) throw v.notFound("Salesperson not found.");
  const password = temporaryPassword();
  const { salt, hash } = passwordRecord(password);
  await query("UPDATE sales_users SET password_hash = $2, password_salt = $3 WHERE id = $1", [id, hash, salt]);
  await query("DELETE FROM sales_sessions WHERE sales_user_id = $1", [id]);
  return { user: toPublicSalesUser(row), temporaryPassword: password };
};
