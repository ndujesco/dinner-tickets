import crypto from "crypto";

export const SESSION_COOKIE = "session";

export function sessionToken(): string {
  return crypto
    .createHash("sha256")
    .update(`dinner:${process.env.ADMIN_PASSWORD ?? ""}`)
    .digest("hex");
}
