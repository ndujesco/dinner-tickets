import { NextRequest, NextResponse } from "next/server";
import { deleteGuest, getGuest, updateGuest } from "@/lib/db";
import { EMAIL_RE } from "@/lib/mail";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  const id = Number((await params).id);
  if (!getGuest(id)) {
    return NextResponse.json({ error: "Guest not found" }, { status: 404 });
  }
  const body = await req.json().catch(() => ({}));
  const fields: { name?: string; email?: string } = {};

  if (body.name !== undefined) {
    const name = String(body.name).trim();
    if (!name) {
      return NextResponse.json({ error: "Name cannot be empty" }, { status: 400 });
    }
    fields.name = name;
  }
  if (body.email !== undefined) {
    const email = String(body.email).trim().toLowerCase();
    if (!EMAIL_RE.test(email)) {
      return NextResponse.json(
        { error: `"${email || "(empty)"}" is not a valid email address` },
        { status: 400 }
      );
    }
    fields.email = email;
  }
  return NextResponse.json({ guest: updateGuest(id, fields) });
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const id = Number((await params).id);
  if (!deleteGuest(id)) {
    return NextResponse.json({ error: "Guest not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
