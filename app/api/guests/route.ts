import { NextRequest, NextResponse } from "next/server";
import { addGuest, getGuestByEmail, listGuests, TicketType } from "@/lib/db";
import { EMAIL_RE } from "@/lib/mail";

export async function GET() {
  return NextResponse.json({ guests: await listGuests() });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const type: TicketType = body.type === "table" ? "table" : "individual";

  if (!name) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }
  if (email) {
    if (!EMAIL_RE.test(email)) {
      return NextResponse.json(
        { error: `"${email}" is not a valid email address` },
        { status: 400 }
      );
    }
    const duplicate = await getGuestByEmail(email);
    if (duplicate) {
      return NextResponse.json(
        { error: `${duplicate.name} is already on the list with this email` },
        { status: 409 }
      );
    }
  }
  return NextResponse.json(
    { guest: await addGuest(name, email, type) },
    { status: 201 }
  );
}
