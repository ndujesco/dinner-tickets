import { apiRoute } from "@/lib/api-server";
import { NextResponse } from "next/server";
import { after } from "next/server";
import { listGuests, type Guest } from "@/lib/db";
import { mailTransporter, reminderHtml } from "@/lib/mail";
import { EVENT } from "@/lib/event";
import { notifyActivity } from "@/lib/notify";

// mass send can take a while on a long guest list
export const maxDuration = 300;

export async function POST() {
  return apiRoute(async () => {
    const all = await listGuests();

    // one reminder per buyer email, carrying all of their tickets
    const byEmail = new Map<string, Guest[]>();
    let skipped = 0;
    for (const g of all) {
      if (!g.email) {
        skipped++;
        continue;
      }
      byEmail.set(g.email, [...(byEmail.get(g.email) ?? []), g]);
    }
    const groups = [...byEmail.entries()];
    if (groups.length === 0) {
      return NextResponse.json(
        { error: "No guest on the list has an email address yet" },
        { status: 400 },
      );
    }

    const transport = await mailTransporter(true);
    const failed: string[] = [];
    let sent = 0;

    // small worker pool so a big list finishes quickly without hammering Gmail
    const queue = [...groups];
    async function worker() {
      for (;;) {
        const next = queue.shift();
        if (!next) return;
        const [email, tickets] = next;
        try {
          await transport.sendMail({
            from: process.env.MAIL_FROM || process.env.SMTP_USER,
            to: email,
            subject: `A reminder: ${EVENT.name} is coming up`,
            html: reminderHtml(tickets),
          });
          sent++;
        } catch {
          failed.push(email);
        }
      }
    }
    await Promise.all(Array.from({ length: 3 }, worker));
    transport.close();

    after(() =>
      notifyActivity(
        `Reminder sent to ${sent} ${sent === 1 ? "buyer" : "buyers"}`,
        "A reminder email went out to everyone on the list",
        [
          ["Reminders sent", String(sent)],
          ["Buyers on the list", String(groups.length)],
          ["Tickets without an email (skipped)", String(skipped)],
          ["Failed", failed.length ? failed.join(", ") : "none"],
        ],
      ),
    );

    return NextResponse.json({ sent, failed, skipped });
  });
}
