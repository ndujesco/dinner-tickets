import { apiRoute, readJsonBody, RequestError } from "@/lib/api-server";
import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { deleteGuest, getGuest, updateGuest } from "@/lib/db";
import { TICKET_TYPES, type TicketType } from "@/lib/event";
import { guestName, guestEmail, passType } from "@/lib/validation";
import { describeGuest, notifyActivity, type ActivityRow } from "@/lib/notify";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  return apiRoute(async () => {
    const { id } = await params;
    const before = await getGuest(id);
    if (!before) {
      return NextResponse.json({ error: "Guest not found" }, { status: 404 });
    }
    const body = await readJsonBody(req);
    const fields: { name?: string; email?: string; type?: TicketType } = {};

    if (body.type !== undefined) {
      fields.type = passType(body.type);
    }
    if (body.name !== undefined) {
      fields.name = guestName(body.name);
    }
    if (body.email !== undefined) {
      fields.email = guestEmail(body.email);
    }

    if (!Object.keys(fields).length)
      throw new RequestError(
        "Provide a name, email address or pass to update.",
      );
    const updated = await updateGuest(id, fields);
    if (!updated) throw new RequestError("Guest not found", 404, "NOT_FOUND");

    if (updated) {
      const changes: ActivityRow[] = [];
      if (before.name !== updated.name) {
        changes.push(["Name", `${before.name} changed to ${updated.name}`]);
      }
      if (before.email !== updated.email) {
        changes.push([
          "Email",
          `${before.email || "(none)"} changed to ${updated.email || "(none)"}`,
        ]);
      }
      if (before.type !== updated.type) {
        const label = (t: TicketType) => TICKET_TYPES[t].label;
        changes.push([
          "Ticket type",
          `${label(before.type)} changed to ${label(updated.type)}`,
        ]);
      }
      if (changes.length > 0) {
        after(() =>
          notifyActivity(
            `Guest edited: ${updated.name}`,
            "A guest's details were changed",
            [...changes, ...describeGuest(updated)],
          ),
        );
      }
    }
    return NextResponse.json({ guest: updated });
  });
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  return apiRoute(async () => {
    const { id } = await params;
    const guest = await getGuest(id);
    if (!guest || !(await deleteGuest(id))) {
      return NextResponse.json({ error: "Guest not found" }, { status: 404 });
    }
    after(() =>
      notifyActivity(
        `Ticket removed: ${guest.name}`,
        "A ticket was removed from the list and its QR code no longer works",
        describeGuest(guest),
      ),
    );
    return NextResponse.json({ ok: true });
  });
}
