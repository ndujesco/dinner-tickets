import QRCode from "qrcode";
import sharp from "sharp";

import { DEFAULT_TICKET_TYPE, EVENT, formatPrice, TICKET_TYPES, type TicketType } from "./event";

import { loadFonts, sparkle, textPath } from "./artwork";
import { ticketUrl } from "./urls";

export { appUrl, ticketUrl } from "./urls";

const W = 720;
const H = 1040;
const QR_SIZE = 380;
const QR_TOP = 300;

/**
 * Renders a branded pass with a high-contrast QR code on a plain light panel.
 */
export async function ticketImage(guest: {
  name: string;
  code: string;
  type?: TicketType;
}): Promise<Buffer> {
  const pass = TICKET_TYPES[guest.type ?? DEFAULT_TICKET_TYPE];
  const qr = await QRCode.toBuffer(ticketUrl(guest.code), {
    width: QR_SIZE,
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: "#183218", light: "#FFFDF7" },
  });

  const { serif, serifItalic, mono } = loadFonts();
  const nameSize =
    guest.name.length > 26 ? 32 : guest.name.length > 18 ? 40 : 46;
  const nameY = QR_TOP + QR_SIZE + 64;

  const svg = `
  <svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="red" x2="0" y2="1">
        <stop stop-color="#7B1520"/><stop offset="1" stop-color="#3B1018"/>
      </linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#red)"/>
    <circle cx="720" cy="0" r="200" fill="#24533E" opacity="0.3"/>
    <circle cx="0" cy="1040" r="170" fill="#24533E" opacity="0.3"/>
    <rect x="26" y="26" width="${W - 52}" height="${H - 52}" rx="16" fill="none" stroke="#D9B764" stroke-width="1.5"/>
    ${sparkle(80, 144, 16, "#D9B764")}
    ${sparkle(W - 80, 144, 16, "#D9B764")}
    ${textPath(mono, EVENT.church.toUpperCase(), W / 2, 76, 12, "#FCF6E9", 2)}
    ${textPath(serif, "DECEMBER", W / 2, 126, 28, "#FCF6E9", 9)}
    ${textPath(serif, "UNSCRIPTED", W / 2, 194, 76, "#FCF6E9", 1)}
    ${textPath(serifItalic, EVENT.theme, W / 2, 228, 21, "#ECDAB0")}
    <rect x="115" y="249" width="490" height="32" rx="16" fill="#214B1E" stroke="#FCF6E9" stroke-width="1"/>
    ${textPath(mono, `${pass.label.toUpperCase()} · ${formatPrice(pass.price)}`, W / 2, 270, 15, "#FCF6E9", 2, 450)}
    <rect x="${(W - QR_SIZE) / 2 - 10}" y="${QR_TOP - 10}" width="${QR_SIZE + 20}" height="${QR_SIZE + 20}" fill="#FFFDF7"/>
    ${textPath(serifItalic, guest.name, W / 2, nameY, nameSize, "#FCF6E9")}
    ${textPath(mono, "ADMIT ONE · ONE SCAN ONLY", W / 2, nameY + 34, 14, "#ECDAB0", 2)}
    ${textPath(mono, EVENT.date.toUpperCase(), W / 2, nameY + 83, 15, "#FCF6E9", 1)}
    ${textPath(mono, `${EVENT.venue.toUpperCase()} · ${EVENT.arrival.toUpperCase()}`, W / 2, nameY + 112, 13, "#ECDAB0", 1)}
    ${textPath(mono, EVENT.address, W / 2, nameY + 139, 12, "#ECDAB0")}
    <line x1="200" y1="926" x2="520" y2="926" stroke="#D9B764" stroke-width="1"/>
    ${sparkle(178, 926, 9, "#D9B764")}
    ${sparkle(W - 178, 926, 9, "#D9B764")}
    ${textPath(mono, guest.code, W / 2, 963, 20, "#FCF6E9", 5)}
    ${textPath(mono, `@${EVENT.social}`, W / 2, 994, 11, "#ECDAB0", 1)}
  </svg>`;

  return sharp(Buffer.from(svg))
    .composite([{ input: qr, top: QR_TOP, left: (W - QR_SIZE) / 2 }])
    .png()
    .toBuffer();
}
