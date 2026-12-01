/** APP_URL is the canonical origin used by metadata, QR codes and email links. */
export function appUrl(): string {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

export function ticketUrl(code: string): string {
  return `${appUrl()}/ticket/${encodeURIComponent(code)}`;
}
