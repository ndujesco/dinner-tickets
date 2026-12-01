import { apiRoute, RequestError } from "@/lib/api-server";
import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { getGuest, getGuestsByPurchase, recordEmailResult } from "@/lib/db";
import { sendTicketEmail } from "@/lib/mail";
import { notifyActivity } from "@/lib/notify";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, { params }: Params) {
  return apiRoute(async () => {
    const { id } = await params;
    const guest = await getGuest(id);
    if (!guest) {
      return NextResponse.json({ error: "Guest not found" }, { status: 404 });
    }
    if (!guest.email)
      throw new RequestError(
        "Add an email address before sending this ticket.",
      );
    // one email carries every ticket bought with this guest's email
    const group = await getGuestsByPurchase(guest.purchaseId);
    const tickets = group.length > 0 ? group : [guest];
    try {
      await sendTicketEmail(tickets);
      for (const t of tickets) await recordEmailResult(t.id, true);
      after(() =>
        notifyActivity(
          tickets.length > 1
            ? `${tickets.length} tickets emailed to ${guest.email}`
            : `Ticket emailed to ${guest.name}`,
          tickets.length > 1
            ? "One email carrying the buyer's tickets was sent"
            : "A ticket email was sent",
          [
            ["Sent to", guest.email],
            ["Tickets in the email", tickets.map((t) => t.name).join(", ")],
            ["Ticket codes", tickets.map((t) => t.code).join(", ")],
          ],
        ),
      );
      return NextResponse.json({ guest: await getGuest(id) });
    } catch (e) {
      const message =
        e instanceof Error ? e.message : "Could not send the email";
      await Promise.all(
        tickets.map((ticket) => recordEmailResult(ticket.id, false, message)),
      );
      after(() =>
        notifyActivity(
          `Email failed for ${guest.name}`,
          "A ticket email could not be sent",
          [
            ["Guest", guest.name],
            ["Email", guest.email || "(none yet)"],
            ["Problem", message],
          ],
        ),
      );
      return NextResponse.json(
        { error: message, guest: await getGuest(id) },
        { status: 502 },
      );
    }
  });
}
