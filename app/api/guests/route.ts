import { apiRoute, readJsonBody } from "@/lib/api-server";
import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { addGuests, countTicketsByEmail, listGuests } from "@/lib/db";
import { TICKET_TYPES } from "@/lib/event";
import {
  guestName,
  guestEmail,
  passType,
  ticketQuantity,
} from "@/lib/validation";
import { notifyActivity } from "@/lib/notify";

export async function GET() {
  return apiRoute(async () => {
    return NextResponse.json({ guests: await listGuests() });
  });
}

export async function POST(req: NextRequest) {
  return apiRoute(async () => {
    const body = await readJsonBody(req);
    const name = guestName(body.name);
    const email = guestEmail(body.email);
    const type = passType(body.type);
    const qty = ticketQuantity(body.qty);

    const before = await countTicketsByEmail(email);
    const created = await addGuests(name, email, type, qty);
    const total = before + created.length;

    after(() =>
      notifyActivity(
        before > 0
          ? `${name}'s tickets increased from ${before} to ${total}`
          : qty > 1
            ? `${qty} tickets added for ${name}`
            : `Ticket added: ${name}`,
        before > 0
          ? `More tickets were bought with an existing email: ${before} before, ${total} now`
          : qty > 1
            ? `${qty} passes were added in one purchase`
            : "A pass was added to the list",
        [
          ["Buyer", name],
          ["Email", email || "(none yet)"],
          ["Ticket type", TICKET_TYPES[type].label],
          ["Tickets in this addition", String(created.length)],
          ...(email
            ? [
                ["Total tickets on this email", String(total)] as [
                  string,
                  string,
                ],
              ]
            : []),
          ["Ticket names", created.map((g) => g.name).join(", ")],
          ["Ticket codes", created.map((g) => g.code).join(", ")],
        ],
      ),
    );

    return NextResponse.json({ guests: created }, { status: 201 });
  });
}
