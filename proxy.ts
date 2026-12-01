import { NextRequest, NextResponse } from "next/server";

const PUBLIC = [
  /^\/login$/,
  /^\/api\/login$/,
  /^\/ticket\//,
  /^\/api\/ticket\//,
  /^\/(?:opengraph-image|twitter-image|icon|apple-icon)(?:\.(?:png|svg|ico))?$/,
  /^\/robots\.txt$/,
];

async function expectedToken(): Promise<string> {
  const data = new TextEncoder().encode(
    `dinner:${process.env.ADMIN_PASSWORD ?? ""}`
  );
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export default async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.some((r) => r.test(pathname))) return NextResponse.next();

  const token = req.cookies.get("session")?.value;
  if (process.env.ADMIN_PASSWORD && token && token === (await expectedToken())) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next|favicon\\.ico).*)"],
};
