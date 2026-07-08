import QRCode from "qrcode";
import sharp from "sharp";

export function eventName(): string {
  return process.env.EVENT_NAME || "Church Dinner";
}

export function appUrl(): string {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

export function ticketUrl(code: string): string {
  return `${appUrl()}/ticket/${code}`;
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const W = 720;
const H = 1000;
const QR_SIZE = 396;
const QR_TOP = 236;

/**
 * Renders the guest's ticket as a "place card" PNG: event name, QR code,
 * the guest's name in serif, and the ticket code.
 */
export async function ticketImage(guest: {
  name: string;
  code: string;
}): Promise<Buffer> {
  const qr = await QRCode.toBuffer(ticketUrl(guest.code), {
    width: QR_SIZE,
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: "#2B2118", light: "#FFFDF8" },
  });

  const name = esc(guest.name);
  const nameSize = guest.name.length > 26 ? 34 : guest.name.length > 18 ? 42 : 50;
  const serif = "Cormorant Garamond, Georgia, 'Times New Roman', serif";
  const mono = "Menlo, 'DejaVu Sans Mono', monospace";

  const svg = `
  <svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${W}" height="${H}" fill="#F7F2E9"/>
    <rect x="26" y="26" width="${W - 52}" height="${H - 52}" fill="none" stroke="#A8781F" stroke-width="2"/>
    <rect x="38" y="38" width="${W - 76}" height="${H - 76}" fill="none" stroke="#A8781F" stroke-width="0.8"/>

    <text x="${W / 2}" y="122" text-anchor="middle" font-family="${serif}" font-size="44" fill="#2B2118" letter-spacing="1">${esc(eventName())}</text>
    <text x="${W / 2}" y="168" text-anchor="middle" font-family="${mono}" font-size="17" fill="#A8781F" letter-spacing="6">ADMIT ONE</text>

    <line x1="200" y1="200" x2="${W - 200}" y2="200" stroke="#A8781F" stroke-width="1"/>

    <rect x="${(W - QR_SIZE) / 2 - 14}" y="${QR_TOP - 14}" width="${QR_SIZE + 28}" height="${QR_SIZE + 28}" fill="#FFFDF8" stroke="#D9CCB4" stroke-width="1"/>

    <text x="${W / 2}" y="${QR_TOP + QR_SIZE + 96}" text-anchor="middle" font-family="${serif}" font-style="italic" font-size="${nameSize}" fill="#2B2118">${name}</text>
    <text x="${W / 2}" y="${QR_TOP + QR_SIZE + 138}" text-anchor="middle" font-family="${mono}" font-size="15" fill="#8A7B6C" letter-spacing="3">THIS TICKET ADMITS ONE PERSON</text>

    <line x1="200" y1="${H - 116}" x2="${W - 200}" y2="${H - 116}" stroke="#A8781F" stroke-width="1"/>
    <text x="${W / 2}" y="${H - 72}" text-anchor="middle" font-family="${mono}" font-size="19" fill="#8A7B6C" letter-spacing="5">${esc(guest.code)}</text>
  </svg>`;

  return sharp(Buffer.from(svg))
    .composite([{ input: qr, top: QR_TOP, left: (W - QR_SIZE) / 2 }])
    .png()
    .toBuffer();
}
