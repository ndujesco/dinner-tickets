import { listGuests, type Guest } from "./db";
import { ACTIVITY_EMAIL, EVENT } from "./event";
import { mailTransporter } from "./mail";

export type ActivityRow = [label: string, value: string];

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function row([label, value]: ActivityRow): string {
  return `
    <tr>
      <td style="padding:6px 14px 6px 0;font-family:Menlo,Consolas,monospace;font-size:11px;letter-spacing:2px;color:#A8781F;white-space:nowrap;vertical-align:top;">${esc(label).toUpperCase()}</td>
      <td style="padding:6px 0;font-size:15px;color:#2B2118;">${esc(value)}</td>
    </tr>`;
}

export function describeGuest(g: Guest): ActivityRow[] {
  return [
    ["Name", g.name],
    ["Email", g.email || "(none yet)"],
    ["Ticket type", g.type === "table" ? "Table for 6" : "Individual"],
    ["Ticket code", g.code],
    ["Ticket email", g.emailSent ? "sent" : g.emailError ? `failed: ${g.emailError}` : "not sent yet"],
    ["Entry", g.checkedIn ? `checked in at ${g.checkedInAt}` : "not arrived"],
  ];
}

/**
 * Emails the organiser a detailed report of an activity. Never throws:
 * a failed notification must not break the action it reports on.
 */
export async function notifyActivity(
  subject: string,
  headline: string,
  rows: ActivityRow[]
): Promise<void> {
  try {
    const all = await listGuests();
    const seats = all.reduce((s, g) => s + (g.type === "table" ? 6 : 1), 0);
    const totals: ActivityRow[] = [
      ["Tickets on the list", String(all.length)],
      ["Seats reserved", String(seats)],
      ["Checked in", String(all.filter((g) => g.checkedIn).length)],
    ];
    const when = new Date().toLocaleString("en-GB", {
      timeZone: "Africa/Lagos",
      dateStyle: "medium",
      timeStyle: "medium",
    });

    const html = `
    <div style="margin:0;padding:24px 16px;background:#F7F2E9;font-family:Georgia,'Times New Roman',serif;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr><td align="center">
          <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#FFFDF8;border:1px solid #E4D9C3;">
            <tr><td style="height:5px;background:#A8781F;font-size:0;line-height:0;">&nbsp;</td></tr>
            <tr><td style="padding:28px 32px 4px;">
              <p style="margin:0;font-family:Menlo,Consolas,monospace;font-size:11px;letter-spacing:4px;color:#A8781F;">${esc(EVENT.name).toUpperCase()} ACTIVITY</p>
              <h1 style="margin:10px 0 0;font-size:24px;font-weight:normal;color:#2B2118;">${esc(headline)}</h1>
              <p style="margin:6px 0 0;font-size:13px;color:#8A7B6C;">${esc(when)} (Lagos time)</p>
            </td></tr>
            <tr><td style="padding:16px 32px 4px;">
              <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-top:1px solid #E4D9C3;">
                ${rows.map(row).join("")}
              </table>
            </td></tr>
            <tr><td style="padding:12px 32px 28px;">
              <p style="margin:0 0 6px;font-family:Menlo,Consolas,monospace;font-size:11px;letter-spacing:3px;color:#8A7B6C;">RUNNING TOTALS</p>
              <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-top:1px solid #E4D9C3;">
                ${totals.map(row).join("")}
              </table>
            </td></tr>
            <tr><td style="height:5px;background:#A8781F;font-size:0;line-height:0;">&nbsp;</td></tr>
          </table>
        </td></tr>
      </table>
    </div>`;

    const transport = await mailTransporter();
    await transport.sendMail({
      from: process.env.MAIL_FROM || process.env.SMTP_USER,
      to: ACTIVITY_EMAIL,
      subject: `[${EVENT.name}] ${subject}`,
      html,
    });
  } catch (e) {
    console.error("Activity notification failed:", e);
  }
}
