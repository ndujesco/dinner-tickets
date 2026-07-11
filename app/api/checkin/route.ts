import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { checkIn } from "@/lib/db";
import { describeGuest, notifyActivity } from "@/lib/notify";

function extractCode(raw: string): string {
  // The QR encodes the ticket URL; accept a bare code too.
  try {
    const url = new URL(raw);
    const match = url.pathname.match(/\/ticket\/([A-Za-z0-9-]+)/);
    if (match) return match[1];
  } catch {
    // not a URL, treat as a bare code
  }
  return raw.trim();
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const raw = String(body.code ?? "").trim();
  if (!raw) {
    return NextResponse.json({ error: "No code provided" }, { status: 400 });
  }
  const code = extractCode(raw).toUpperCase();
  const result = await checkIn(code);

  // notify after responding, so the scan stays instant at the door
  after(() => {
    if (result.status === "ok") {
      const isTable = result.guest.type === "table";
      return notifyActivity(
        `Checked in: ${result.guest.name}${isTable ? " (table for 6)" : ""}`,
        isTable
          ? "A table for 6 arrived; the holder receives 6 hand tags"
          : "A guest was scanned in at the entrance",
        describeGuest(result.guest)
      );
    }
    if (result.status === "already") {
      return notifyActivity(
        `Duplicate scan blocked: ${result.guest.name}`,
        "A ticket that was already used got scanned again and entry was refused",
        describeGuest(result.guest)
      );
    }
    return notifyActivity(
      "Unknown ticket scanned",
      "A code that is not on the list was scanned and entry was refused",
      [["Scanned code", code]]
    );
  });

  return NextResponse.json(result);
}
