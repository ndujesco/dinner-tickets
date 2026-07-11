import { NextRequest, NextResponse } from "next/server";
import { deleteGuest, getGuest, getGuestByEmail, updateGuest } from "@/lib/db";
import { EMAIL_RE } from "@/lib/mail";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const existing = await getGuest(id);
  if (!existing) {
    return NextResponse.json({ error: "Guest not found" }, { status: 404 });
  }
  const body = await req.json().catch(() => ({}));
  const fields: { name?: string; email?: string; type?: "individual" | "table" } = {};

  if (body.type !== undefined) {
    fields.type = body.type === "table" ? "table" : "individual";
  }

  if (body.name !== undefined) {
    const name = String(body.name).trim();
    if (!name) {
      return NextResponse.json({ error: "Name cannot be empty" }, { status: 400 });
    }
    fields.name = name;
  }
  if (body.email !== undefined) {
    const email = String(body.email).trim().toLowerCase();
    if (email) {
      if (!EMAIL_RE.test(email)) {
        return NextResponse.json(
          { error: `"${email}" is not a valid email address` },
          { status: 400 }
        );
      }
      const other = await getGuestByEmail(email);
      if (other && other.id !== id) {
        return NextResponse.json(
          { error: `${other.name} is already on the list with this email` },
          { status: 409 }
        );
      }
    }
    fields.email = email;
  }
  return NextResponse.json({ guest: await updateGuest(id, fields) });
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  if (!(await deleteGuest(id))) {
    return NextResponse.json({ error: "Guest not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
