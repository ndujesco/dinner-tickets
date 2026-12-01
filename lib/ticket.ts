import path from "path";
import QRCode from "qrcode";
import sharp from "sharp";
import * as fontkit from "fontkit";
import type { Font } from "fontkit";

import { DEFAULT_TICKET_TYPE, EVENT, formatPrice, TICKET_TYPES, type TicketType } from "./event";

export function appUrl(): string {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

export function ticketUrl(code: string): string {
  return `${appUrl()}/ticket/${code}`;
}

/*
 * All text on the ticket is converted to vector paths with bundled fonts,
 * so the image looks the same on every machine. SVG <text> depends on the
 * host's installed fonts and silently drops text on bare servers.
 */
let fonts: { serif: Font; serifItalic: Font; mono: Font } | null = null;

function loadFonts() {
  if (!fonts) {
    const dir = path.join(process.cwd(), "assets", "fonts");
    const load = (file: string) => fontkit.openSync(path.join(dir, file)) as Font;
    fonts = {
      serif: load("CormorantGaramond-SemiBold.ttf"),
      serifItalic: load("CormorantGaramond-SemiBoldItalic.ttf"),
      mono: load("SpaceMono-Regular.ttf"),
    };
  }
  return fonts;
}

function textPath(
  font: Font,
  text: string,
  centerX: number,
  baselineY: number,
  size: number,
  fill: string,
  letterSpacing = 0,
  maxWidth = 600
): string {
  let scale = size / font.unitsPerEm;
  const run = font.layout(text);
  const glyphWidth = run.positions.reduce((sum, p) => sum + p.xAdvance * scale, 0);
  const spacingWidth = letterSpacing * Math.max(0, run.glyphs.length - 1);
  const fit = Math.min(1, maxWidth / (glyphWidth + spacingWidth));
  scale *= fit;
  letterSpacing *= fit;
  const width = (glyphWidth + spacingWidth) * fit;

  let x = centerX - width / 2;
  const parts: string[] = [];
  run.glyphs.forEach((glyph, i) => {
    const pos = run.positions[i];
    const d = glyph.path.toSVG();
    if (d) {
      const gx = (x + pos.xOffset * scale).toFixed(2);
      const gy = (baselineY - pos.yOffset * scale).toFixed(2);
      parts.push(
        `<path d="${d}" transform="translate(${gx} ${gy}) scale(${scale.toFixed(6)} ${(-scale).toFixed(6)})" fill="${fill}"/>`
      );
    }
    x += pos.xAdvance * scale + letterSpacing;
  });
  return parts.join("");
}

/** A four point sparkle (✦) drawn with concave curves. */
function sparkle(cx: number, cy: number, r: number, fill: string): string {
  const k = r * 0.18;
  return `<path d="M ${cx} ${cy - r} Q ${cx + k} ${cy - k} ${cx + r} ${cy} Q ${cx + k} ${cy + k} ${cx} ${cy + r} Q ${cx - k} ${cy + k} ${cx - r} ${cy} Q ${cx - k} ${cy - k} ${cx} ${cy - r} Z" fill="${fill}"/>`;
}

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
        <stop stop-color="#9B0B15"/><stop offset="1" stop-color="#300507"/>
      </linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#red)"/>
    <path d="M0 0H190L0 190ZM720 0H530L720 190ZM0 1040H180L0 860ZM720 1040H540L720 860Z" fill="#214B1E" opacity="0.8"/>
    <rect x="26" y="26" width="${W - 52}" height="${H - 52}" fill="none" stroke="#D9B764" stroke-width="2"/>
    <rect x="36" y="36" width="${W - 72}" height="${H - 72}" fill="none" stroke="#D9B764" stroke-width="0.6"/>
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
