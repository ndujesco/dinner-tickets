import { NextRequest, NextResponse } from "next/server";
import { checkIn } from "@/lib/db";

function extractCode(raw: string): string {
  // The QR encodes the ticket URL; accept a bare code too.
  try {
    const url = new URL(raw);
    const match = url.pathname.match(/\/ticket\/([A-Za-z0-9-]+)/);
    if (match) return match[1];
  } catch {
    // not a URL — treat as a bare code
  }
  return raw.trim();
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const raw = String(body.code ?? "").trim();
  if (!raw) {
    return NextResponse.json({ error: "No code provided" }, { status: 400 });
  }
  const result = await checkIn(extractCode(raw).toUpperCase());
  return NextResponse.json(result);
}
