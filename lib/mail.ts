import { promises as dns } from "dns";
import nodemailer from "nodemailer";
import type { Guest } from "./db";
import { EVENT } from "./event";
import { ticketImage, ticketUrl } from "./ticket";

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

export function emailHtml(tickets: Guest[]): string {
  const event = EVENT.name;
  const buyer = tickets[0];
  const isTable = buyer.type === "table";
  const many = tickets.length > 1;
  const confirmLine = isTable
    ? "Thank you! Your payment has been received and your <strong>table for six</strong> at the dinner is confirmed."
    : many
      ? `Thank you! Your payment has been received and your <strong>${tickets.length} tickets</strong> for the dinner are confirmed.`
      : "Thank you! Your payment has been received and your seat at the dinner is confirmed.";
  const admitLine = isTable
    ? `This ticket covers a <strong style="color:#7A2733;">table of six</strong> and is scanned once, by you.
       At the entrance you&rsquo;ll receive six hand tags for your table; your guests enter by showing theirs.`
    : many
      ? `Each ticket admits <strong style="color:#7A2733;">one person only</strong> and can be scanned once.
         Forward each guest their own ticket link so they arrive with their own QR code.`
      : `This ticket admits <strong style="color:#7A2733;">one person only</strong> and can be scanned once.`;
  const detailRow = (label: string, value: string) => `
            <tr>
              <td style="padding:10px 16px 10px 0;font-family:Menlo,Consolas,monospace;font-size:11px;letter-spacing:2px;color:#A8781F;white-space:nowrap;vertical-align:middle;">${label}</td>
              <td style="padding:10px 0;font-size:15px;color:#2B2118;text-align:right;">${value}</td>
            </tr>`;
  return `
  <div style="margin:0;padding:32px 16px;background:#F7F2E9;font-family:Georgia,'Times New Roman',serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr><td align="center">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#FFFDF8;border:1px solid #E4D9C3;">

          <tr><td bgcolor="#1C1410" style="background:#1C1410;padding:44px 40px 40px;text-align:center;">
            <p style="margin:0;font-size:16px;color:#C9A24B;letter-spacing:8px;">&#10022;</p>
            <p style="margin:16px 0 0;font-family:Menlo,Consolas,monospace;font-size:11px;letter-spacing:5px;color:#C9A24B;">${isTable ? "TABLE FOR SIX CONFIRMED" : "YOU&rsquo;RE CONFIRMED"}</p>
            <h1 style="margin:14px 0 0;font-size:34px;font-weight:normal;color:#F7F2E9;">${event}</h1>
            <p style="margin:8px 0 0;font-size:16px;font-style:italic;color:#F7F2E9;opacity:0.75;">${EVENT.theme}</p>
          </td></tr>
          <tr><td style="height:3px;background:#A8781F;font-size:0;line-height:0;">&nbsp;</td></tr>

          <tr><td style="padding:36px 44px 0;text-align:center;">
            <p style="margin:0;font-size:16px;line-height:1.7;color:#4A4038;">
              Dear ${buyer.name},<br/><br/>
              ${confirmLine}
              ${many ? "Your tickets are below." : "Your personal ticket is below."}
              Please have ${many ? "them" : "it"} ready on your phone at the entrance.
            </p>
          </td></tr>

          <tr><td style="padding:28px 44px 0;">
            <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-top:1px solid #E4D9C3;border-bottom:1px solid #E4D9C3;">
              ${detailRow("DATE", EVENT.date)}
              ${detailRow("DRESS CODE", EVENT.dress)}
              ${detailRow("ARRIVAL", EVENT.arrival)}
            </table>
          </td></tr>

          ${tickets
            .map(
              (t, i) => `
          <tr><td style="padding:${i === 0 ? 32 : 16}px 44px 0;text-align:center;">
            ${many ? `<p style="margin:0 0 10px;font-family:Menlo,Consolas,monospace;font-size:11px;letter-spacing:3px;color:#A8781F;">TICKET ${i + 1} OF ${tickets.length} &middot; ${t.name.toUpperCase()}</p>` : ""}
            <img src="cid:ticket${i}" alt="Dinner ticket QR code for ${t.name}" width="340" style="width:340px;max-width:100%;border:1px solid #E4D9C3;"/>
            <p style="margin:10px 0 0;font-size:13px;color:#8A7B6C;">
              <a href="${ticketUrl(t.code)}" style="color:#7A2733;">Open this ticket in your browser</a>
            </p>
          </td></tr>`
            )
            .join("")}

          <tr><td style="padding:24px 44px 40px;text-align:center;">
            <p style="margin:0;font-size:13px;line-height:1.7;color:#8A7B6C;">
              ${admitLine}
            </p>
          </td></tr>

          <tr><td bgcolor="#1C1410" style="background:#1C1410;padding:22px 40px;text-align:center;">
            <p style="margin:0;font-size:13px;font-style:italic;color:#F7F2E9;opacity:0.85;">We look forward to having you at the table.</p>
            <p style="margin:8px 0 0;font-family:Menlo,Consolas,monospace;font-size:10px;letter-spacing:3px;color:#C9A24B;">${event.toUpperCase()} &middot; ${EVENT.date.toUpperCase()}</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </div>`;
}

export function reminderHtml(tickets: Guest[]): string {
  const buyer = tickets[0];
  const many = tickets.length > 1;
  const isTable = buyer.type === "table";
  const detailRow = (label: string, value: string) => `
            <tr>
              <td style="padding:10px 16px 10px 0;font-family:Menlo,Consolas,monospace;font-size:11px;letter-spacing:2px;color:#A8781F;white-space:nowrap;vertical-align:middle;">${label}</td>
              <td style="padding:10px 0;font-size:15px;color:#2B2118;text-align:right;">${value}</td>
            </tr>`;
  return `
  <div style="margin:0;padding:32px 16px;background:#F7F2E9;font-family:Georgia,'Times New Roman',serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr><td align="center">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#FFFDF8;border:1px solid #E4D9C3;">

          <tr><td bgcolor="#1C1410" style="background:#1C1410;padding:44px 40px 40px;text-align:center;">
            <p style="margin:0;font-size:16px;color:#C9A24B;letter-spacing:8px;">&#10022;</p>
            <p style="margin:16px 0 0;font-family:Menlo,Consolas,monospace;font-size:11px;letter-spacing:5px;color:#C9A24B;">A GENTLE REMINDER</p>
            <h1 style="margin:14px 0 0;font-size:34px;font-weight:normal;color:#F7F2E9;">${EVENT.name}</h1>
            <p style="margin:8px 0 0;font-size:16px;font-style:italic;color:#F7F2E9;opacity:0.75;">${EVENT.theme}</p>
          </td></tr>
          <tr><td style="height:3px;background:#A8781F;font-size:0;line-height:0;">&nbsp;</td></tr>

          <tr><td style="padding:36px 44px 0;text-align:center;">
            <p style="margin:0;font-size:16px;line-height:1.7;color:#4A4038;">
              Dear ${buyer.name},<br/><br/>
              The dinner is almost here and we can&rsquo;t wait to host you.
              ${
                isTable
                  ? "Your table for six is reserved."
                  : many
                    ? `Your ${tickets.length} tickets are confirmed.`
                    : "Your seat is confirmed."
              }
              Please have your ticket ready on your phone at the entrance.
            </p>
          </td></tr>

          <tr><td style="padding:28px 44px 0;">
            <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-top:1px solid #E4D9C3;border-bottom:1px solid #E4D9C3;">
              ${detailRow("DATE", EVENT.date)}
              ${detailRow("DRESS CODE", EVENT.dress)}
              ${detailRow("ARRIVAL", EVENT.arrival)}
            </table>
          </td></tr>

          <tr><td style="padding:24px 44px 0;text-align:center;">
            ${tickets
              .map(
                (t) => `
            <p style="margin:0 0 8px;font-size:14px;color:#4A4038;">
              ${t.name}: <a href="${ticketUrl(t.code)}" style="color:#7A2733;">open ticket</a>
            </p>`
              )
              .join("")}
          </td></tr>

          <tr><td style="padding:20px 44px 40px;text-align:center;">
            <p style="margin:0;font-size:13px;line-height:1.7;color:#8A7B6C;">
              ${
                isTable
                  ? "Your ticket is scanned once, by you; your table receives six hand tags at the entrance."
                  : many
                    ? "Each ticket admits one person and is scanned once. Forward each guest their own ticket link."
                    : "Your ticket admits one person and is scanned once."
              }
            </p>
          </td></tr>

          <tr><td bgcolor="#1C1410" style="background:#1C1410;padding:22px 40px;text-align:center;">
            <p style="margin:0;font-size:13px;font-style:italic;color:#F7F2E9;opacity:0.85;">See you at the table.</p>
            <p style="margin:8px 0 0;font-family:Menlo,Consolas,monospace;font-size:10px;letter-spacing:3px;color:#C9A24B;">${EVENT.name.toUpperCase()} &middot; ${EVENT.date.toUpperCase()}</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </div>`;
}

/** Sends one email to the buyer containing every ticket in the group. */
export async function sendTicketEmail(tickets: Guest[]): Promise<void> {
  const buyer = tickets[0];
  if (!buyer.email) {
    throw new Error(
      `${buyer.name} has no email address yet. Edit the guest and add one first.`
    );
  }
  if (!EMAIL_RE.test(buyer.email)) {
    throw new Error(`"${buyer.email}" doesn't look like a valid email address`);
  }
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
        tickets.length > 1 ? `dinner-ticket-${i + 1}.png` : "dinner-ticket.png",
      content,
      cid: `ticket${i}`,
    })),
  });
}
