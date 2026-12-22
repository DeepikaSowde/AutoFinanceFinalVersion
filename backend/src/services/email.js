// src/services/email.js
//
// Sends email through Brevo's transactional API (https://www.brevo.com).
// Set BREVO_API_KEY and EMAIL_FROM (a sender verified in Brevo, e.g.
// demo@yazhsey.in). Without a key nothing is sent: the email is printed to
// the server log instead, which is what local testing uses.

const BREVO_URL = "https://api.brevo.com/v3/smtp/email";

export const emailConfigured = () => Boolean(process.env.BREVO_API_KEY && process.env.EMAIL_FROM);

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

export { escapeHtml };

/**
 * @returns {Promise<{ sent: boolean, logged?: boolean }>} — throws when Brevo refuses.
 */
export const sendEmail = async ({ to, toName, subject, html, text }) => {
  if (!emailConfigured()) {
    console.log(
      `\n[email not sent: BREVO_API_KEY / EMAIL_FROM not set]\nTo: ${to}\nSubject: ${subject}\n${text || ""}\n`
    );
    return { sent: false, logged: true };
  }

  const response = await fetch(BREVO_URL, {
    method: "POST",
    headers: {
      "api-key": process.env.BREVO_API_KEY,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      sender: { email: process.env.EMAIL_FROM, name: process.env.EMAIL_FROM_NAME || "NidhiPay" },
      to: [{ email: to, ...(toName ? { name: toName } : {}) }],
      ...(process.env.EMAIL_REPLY_TO ? { replyTo: { email: process.env.EMAIL_REPLY_TO } } : {}),
      subject,
      htmlContent: html,
      ...(text ? { textContent: text } : {}),
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Email was not sent (Brevo ${response.status}): ${detail.slice(0, 300)}`);
  }

  return { sent: true };
};

/* ---------- the NidhiPay email layout ---------- */

const CONTACT = "YazhSey Technologies, Dindigul · +91 73731 14666 · www.yazhsey.in";

export const brandedEmail = ({ heading, paragraphs = [], button, after = "" }) => `<!DOCTYPE html>
<html><body style="margin:0;background:#f4f6f5;font-family:Arial,Helvetica,sans-serif;color:#10231d">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f5;padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e3e7e5">
<tr><td style="background:#006052;padding:18px 24px;font-size:20px;font-weight:bold;color:#ffffff">Nidhi<span style="color:#3ddc97">Pay</span></td></tr>
<tr><td style="padding:24px;font-size:15px;line-height:1.6;color:#33433d">
<h2 style="margin:0 0 10px;font-size:19px;color:#10231d">${heading}</h2>
${paragraphs.map((p) => `<p style="margin:0 0 12px">${p}</p>`).join("\n")}
${button ? `<p style="margin:20px 0"><a href="${escapeHtml(button.href)}" style="background:#006052;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:bold;display:inline-block">${escapeHtml(button.label)}</a></p>` : ""}
${after}
</td></tr>
<tr><td style="padding:12px 24px;font-size:11px;color:#8a9a94;border-top:1px solid #eef1f0">NidhiPay · ${CONTACT}</td></tr>
</table></td></tr></table></body></html>`;
