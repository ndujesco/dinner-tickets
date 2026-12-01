import { promises as dns } from "dns";
import nodemailer from "nodemailer";
import type { Guest } from "./db";
import { EVENT } from "./event";
import { emailHtml } from "./email-templates";

export { emailHtml, reminderHtml } from "./email-templates";

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function mailTransporter(pool = false) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    throw new Error(
      "Email is not configured yet. Set SMTP_HOST, SMTP_USER and SMTP_PASS in .env.local"
    );
  }
  const port = Number(SMTP_PORT || 587);
  // Connect via IPv4 because some networks resolve Gmail to unreachable IPv6 addresses
  const { address } = await dns.lookup(SMTP_HOST, { family: 4 });
  return nodemailer.createTransport({
    host: address,
    port,
    secure: port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    tls: { servername: SMTP_HOST },
    ...(pool ? { pool: true, maxConnections: 3, maxMessages: 100 } : {}),
  });
}

/** Sends one email to the buyer containing every ticket in the group. */
export async function sendTicketEmail(tickets: Guest[]): Promise<void> {
  if (!tickets.length) throw new Error("At least one ticket is required");
  const buyer = tickets[0];
  if (!buyer.email) {
    throw new Error(
      `${buyer.name} has no email address yet. Edit the guest and add one first.`
    );
  }
  if (!EMAIL_RE.test(buyer.email)) {
    throw new Error(`"${buyer.email}" doesn't look like a valid email address`);
  }
  // Guest CRUD and activity mail must not load the native image renderer.
  const { ticketImage } = await import("./ticket");
  const images = await Promise.all(tickets.map((t) => ticketImage(t)));
  const transport = await mailTransporter();
  await transport.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to: buyer.email,
    subject:
      tickets.length > 1
        ? `Your ${tickets.length} tickets for ${EVENT.name}`
        : `Your ticket for ${EVENT.name}`,
    html: emailHtml(tickets),
    attachments: images.map((content, i) => ({
      filename:
        tickets.length > 1 ? `${EVENT.id}-ticket-${i + 1}.png` : `${EVENT.id}-ticket.png`,
      content,
      cid: `ticket${i}`,
    })),
  });
}
