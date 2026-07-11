import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { addGuests, countTicketsByEmail, listGuests, TicketType } from "@/lib/db";
import { EMAIL_RE } from "@/lib/mail";
import { notifyActivity } from "@/lib/notify";

export async function GET() {
  return NextResponse.json({ guests: await listGuests() });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const type: TicketType = body.type === "table" ? "table" : "individual";
  const qty =
    type === "table"
      ? 1
      : Math.min(10, Math.max(1, Math.trunc(Number(body.qty) || 1)));

  if (!name) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }
  if (email && !EMAIL_RE.test(email)) {
    return NextResponse.json(
      { error: `"${email}" is not a valid email address` },
      { status: 400 }
    );
  }

  const before = await countTicketsByEmail(email);
  const created = await addGuests(name, email, type, qty);
  const total = before + created.length;

  after(() =>
    notifyActivity(
      type === "table"
        ? `Table for 6 added: ${name}`
        : before > 0
          ? `${name}'s tickets increased from ${before} to ${total}`
          : qty > 1
            ? `${qty} tickets added for ${name}`
            : `Ticket added: ${name}`,
      type === "table"
        ? "A table for 6 was added to the list"
        : before > 0
          ? `More tickets were bought with an existing email: ${before} before, ${total} now`
          : qty > 1
            ? `${qty} individual tickets were added in one purchase`
            : "An individual ticket was added to the list",
      [
        ["Buyer", name],
        ["Email", email || "(none yet)"],
        ["Ticket type", type === "table" ? "Table for 6" : "Individual"],
        ["Tickets in this addition", String(created.length)],
        ...(email ? [["Total tickets on this email", String(total)] as [string, string]] : []),
        ["Ticket names", created.map((g) => g.name).join(", ")],
        ["Ticket codes", created.map((g) => g.code).join(", ")],
      ]
    )
  );

  return NextResponse.json({ guests: created }, { status: 201 });
}
