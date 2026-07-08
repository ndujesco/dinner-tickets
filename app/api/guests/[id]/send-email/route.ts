import { NextRequest, NextResponse } from "next/server";
import { getGuest, recordEmailResult } from "@/lib/db";
import { sendTicketEmail } from "@/lib/mail";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const guest = await getGuest(id);
  if (!guest) {
    return NextResponse.json({ error: "Guest not found" }, { status: 404 });
  }
  try {
    await sendTicketEmail(guest);
    await recordEmailResult(id, true);
    return NextResponse.json({ guest: await getGuest(id) });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not send the email";
    await recordEmailResult(id, false, message);
    return NextResponse.json(
      { error: message, guest: await getGuest(id) },
      { status: 502 }
    );
  }
}
