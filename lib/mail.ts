import { promises as dns } from "dns";
import nodemailer from "nodemailer";
import type { Guest } from "./db";
import { EVENT } from "./event";
import { ticketImage, ticketUrl } from "./ticket";

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

async function transporter() {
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
  });
}

function emailHtml(guest: Guest): string {
  const event = EVENT.name;
  const isTable = guest.type === "table";
  const confirmLine = isTable
    ? "Thank you! Your payment has been received and your <strong>table for six</strong> at the dinner is confirmed."
    : "Thank you! Your payment has been received and your seat at the dinner is confirmed.";
  const admitLine = isTable
    ? `This ticket covers a <strong style="color:#7A2733;">table of six</strong> and is scanned once, by you.
       At the entrance you&rsquo;ll receive six hand tags for your table; your guests enter by showing theirs.`
    : `This ticket admits <strong style="color:#7A2733;">one person only</strong> and can be scanned once.`;
  const detailRow = (label: string, value: string) => `
            <tr>
              <td style="padding:7px 14px 7px 0;font-family:Menlo,Consolas,monospace;font-size:11px;letter-spacing:2px;color:#A8781F;white-space:nowrap;vertical-align:top;">${label}</td>
              <td style="padding:7px 0;font-size:15px;color:#2B2118;">${value}</td>
            </tr>`;
  return `
  <div style="margin:0;padding:32px 16px;background:#F7F2E9;font-family:Georgia,'Times New Roman',serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr><td align="center">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#FFFDF8;border:1px solid #E4D9C3;">
          <tr><td style="height:6px;background:#A8781F;font-size:0;line-height:0;">&nbsp;</td></tr>
          <tr><td style="padding:40px 40px 8px;text-align:center;">
            <p style="margin:0;font-family:Menlo,Consolas,monospace;font-size:12px;letter-spacing:5px;color:#A8781F;">${isTable ? "TABLE FOR SIX CONFIRMED" : "YOU&rsquo;RE CONFIRMED"}</p>
            <h1 style="margin:14px 0 0;font-size:32px;font-weight:normal;color:#2B2118;">${event}</h1>
            <p style="margin:6px 0 0;font-size:17px;font-style:italic;color:#8A7B6C;">${EVENT.theme}</p>
          </td></tr>
          <tr><td style="padding:20px 40px 0;text-align:center;">
            <p style="margin:0;font-size:17px;line-height:1.6;color:#4A4038;">
              Dear ${guest.name},<br/><br/>
              ${confirmLine}
              Your personal ticket is below. Please have it ready on your phone at the entrance,
              where it will be scanned before you&rsquo;re admitted.
            </p>
          </td></tr>
          <tr><td style="padding:24px 40px 0;">
            <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-top:1px solid #E4D9C3;border-bottom:1px solid #E4D9C3;padding:0;">
              ${detailRow("DATE", EVENT.date)}
              ${detailRow("DRESS CODE", EVENT.dress)}
              ${detailRow("ARRIVAL", EVENT.arrival)}
            </table>
          </td></tr>
          <tr><td style="padding:28px 40px;text-align:center;">
            <img src="cid:ticket" alt="Your dinner ticket QR code" width="360" style="width:360px;max-width:100%;border:1px solid #E4D9C3;"/>
          </td></tr>
          <tr><td style="padding:0 40px 8px;text-align:center;">
            <p style="margin:0;font-size:14px;line-height:1.6;color:#8A7B6C;">
              ${admitLine}
              If the image doesn&rsquo;t load, you can open your ticket here:<br/>
              <a href="${ticketUrl(guest.code)}" style="color:#7A2733;">${ticketUrl(guest.code)}</a>
            </p>
          </td></tr>
          <tr><td style="padding:28px 40px 36px;text-align:center;">
            <p style="margin:0;font-size:15px;color:#4A4038;">We look forward to having you at the table.</p>
          </td></tr>
          <tr><td style="height:6px;background:#A8781F;font-size:0;line-height:0;">&nbsp;</td></tr>
        </table>
      </td></tr>
    </table>
  </div>`;
}

export async function sendTicketEmail(guest: Guest): Promise<void> {
  if (!guest.email) {
    throw new Error(
      `${guest.name} has no email address yet. Edit the guest and add one first.`
    );
  }
  if (!EMAIL_RE.test(guest.email)) {
    throw new Error(`"${guest.email}" doesn't look like a valid email address`);
  }
  const png = await ticketImage(guest);
  const transport = await transporter();
  await transport.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to: guest.email,
    subject: `Your ticket for ${EVENT.name}`,
    html: emailHtml(guest),
    attachments: [
      { filename: "dinner-ticket.png", content: png, cid: "ticket" },
    ],
  });
}
