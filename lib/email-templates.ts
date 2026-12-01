import type { Guest } from "./db";
import { EVENT, formatPrice, TICKET_TYPES } from "./event";
import { ticketUrl } from "./ticket";

function esc(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]!);
}

function renderEmail(tickets: Guest[], reminder: boolean): string {
  if (!tickets.length) throw new Error("At least one ticket is required");
  const buyer = tickets[0];
  const many = tickets.length > 1;
  const detailRow = (label: string, value: string) => `
    <tr>
      <td style="padding:10px 12px 10px 0;font-family:Arial,sans-serif;font-size:11px;letter-spacing:1px;color:#6B582D;vertical-align:top;">${esc(label)}</td>
      <td style="padding:10px 0;font-family:Arial,sans-serif;font-size:14px;color:#25301E;text-align:right;">${esc(value)}</td>
    </tr>`;

  return `
  <div style="margin:0;padding:28px 12px;background:#FCF6E9;font-family:Georgia,'Times New Roman',serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr><td align="center">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#FFFDF7;border:1px solid #E2D9BF;">
          <tr><td bgcolor="#740812" style="background:#740812;padding:32px 20px;text-align:center;">
            <p style="margin:0;font-family:Arial,sans-serif;font-size:10px;letter-spacing:2px;color:#ECDAB0;">${esc(EVENT.church.toUpperCase())}</p>
            <p style="margin:20px 0 0;font-size:22px;color:#D9B764;">&#10022;</p>
            <h1 style="margin:10px 0 0;font-size:38px;font-weight:normal;color:#FCF6E9;">${esc(EVENT.name)}</h1>
            <p style="margin:12px 0 0;font-size:16px;font-style:italic;line-height:1.5;color:#ECDAB0;">${esc(EVENT.theme)}</p>
            <p style="margin:22px 0 0;font-family:Arial,sans-serif;font-size:11px;letter-spacing:3px;color:#FCF6E9;">${reminder ? "SEE YOU SOON" : "YOU&rsquo;RE CONFIRMED"}</p>
          </td></tr>
          <tr><td style="height:3px;background:#BB8B36;font-size:0;">&nbsp;</td></tr>
          <tr><td style="padding:28px 24px 0;text-align:center;">
            <p style="margin:0;font-size:16px;line-height:1.7;color:#464B3E;">
              Dear ${esc(buyer.name)},<br/><br/>
              ${reminder
                ? `December Unscripted is coming up, and we can&rsquo;t wait to celebrate with you. Your ${many ? `${tickets.length} passes are` : "pass is"} confirmed.`
                : `Thank you! Your payment has been received and your ${many ? `${tickets.length} passes for ${esc(EVENT.name)} are` : `pass for ${esc(EVENT.name)} is`} confirmed.`}
              Please have ${many ? "each guest&rsquo;s own ticket" : "your ticket"} ready on your phone at the entrance.
            </p>
          </td></tr>
          <tr><td style="padding:24px 24px 0;">
            <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-top:1px solid #E2D9BF;border-bottom:1px solid #E2D9BF;">
              ${detailRow("DATE", EVENT.date)}
              ${detailRow("TIME", EVENT.arrival)}
              ${detailRow("VENUE", `${EVENT.venue}, ${EVENT.church}, ${EVENT.address}`)}
            </table>
          </td></tr>
          ${tickets.map((ticket, i) => {
            const pass = TICKET_TYPES[ticket.type];
            return `
          <tr><td style="padding:26px 24px 0;text-align:center;">
            <p style="margin:0;font-family:Arial,sans-serif;font-size:12px;line-height:1.6;color:#214B1E;">
              ${many ? `TICKET ${i + 1} OF ${tickets.length} &middot; ` : ""}${esc(ticket.name)}<br/>
              <strong>${esc(pass.label)} &middot; ${esc(formatPrice(pass.price))}</strong>
            </p>
            ${reminder ? "" : `<img src="cid:ticket${i}" alt="${esc(EVENT.name)} ticket for ${esc(ticket.name)}" width="340" style="display:block;margin:14px auto 0;width:340px;max-width:100%;border:1px solid #E2D9BF;"/>`}
            <p style="margin:12px 0 0;font-family:Arial,sans-serif;font-size:14px;">
              <a href="${esc(ticketUrl(ticket.code))}" style="color:#970D18;">Open ${many ? "this" : "your"} ticket</a>
            </p>
          </td></tr>`;
          }).join("")}
          <tr><td style="padding:24px;text-align:center;">
            <p style="margin:0;font-family:Arial,sans-serif;font-size:13px;line-height:1.7;color:#707365;">
              Each ticket admits <strong>one person</strong> and can be scanned once.
              ${many ? "Forward each guest their own ticket link so they can arrive separately." : "Keep your ticket safe until you arrive."}
            </p>
            <p style="margin:16px 0 0;font-size:14px;line-height:1.7;color:#464B3E;">${esc(EVENT.activities.join(" · "))}</p>
          </td></tr>
          <tr><td bgcolor="#214B1E" style="background:#214B1E;padding:22px;text-align:center;">
            <p style="margin:0;font-size:15px;font-style:italic;color:#FCF6E9;">Connect, laugh, create memories and share love.</p>
            <p style="margin:10px 0 0;font-family:Arial,sans-serif;font-size:11px;color:#ECDAB0;">@${esc(EVENT.social)}</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </div>`;
}

export function emailHtml(tickets: Guest[]): string {
  return renderEmail(tickets, false);
}

export function reminderHtml(tickets: Guest[]): string {
  return renderEmail(tickets, true);
}
