import { apiRoute } from "@/lib/api-server";
import { NextRequest, NextResponse } from "next/server";
import { getGuestByCode } from "@/lib/db";
import { ticketImage } from "@/lib/ticket";
import { EVENT } from "@/lib/event";

type Params = { params: Promise<{ code: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  return apiRoute(async () => {
    const code = (await params).code.toUpperCase();
    const guest = await getGuestByCode(code);
    if (!guest) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }
    const png = await ticketImage(guest);
    return new NextResponse(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `inline; filename="${EVENT.id}-ticket-${code}.png"`,
        "Cache-Control": "private, max-age=60",
      },
    });
  });
}
