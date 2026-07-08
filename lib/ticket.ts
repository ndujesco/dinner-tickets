import path from "path";
import QRCode from "qrcode";
import sharp from "sharp";
import * as fontkit from "fontkit";
import type { Font } from "fontkit";

export function eventName(): string {
  return process.env.EVENT_NAME || "Church Dinner";
}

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
  letterSpacing = 0
): string {
  const scale = size / font.unitsPerEm;
  const run = font.layout(text);
  const width =
    run.positions.reduce((sum, p) => sum + p.xAdvance * scale, 0) +
    letterSpacing * Math.max(0, run.glyphs.length - 1);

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

const W = 720;
const H = 1000;
const QR_SIZE = 396;
const QR_TOP = 236;

/**
 * Renders the guest's ticket as a "place card" PNG: event name, QR code,
 * the guest's name, and the ticket code.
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

  const { serif, serifItalic, mono } = loadFonts();
  const nameSize =
    guest.name.length > 26 ? 34 : guest.name.length > 18 ? 42 : 50;
  const nameY = QR_TOP + QR_SIZE + 96;

  const svg = `
  <svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${W}" height="${H}" fill="#F7F2E9"/>
    <rect x="26" y="26" width="${W - 52}" height="${H - 52}" fill="none" stroke="#A8781F" stroke-width="2"/>
    <rect x="38" y="38" width="${W - 76}" height="${H - 76}" fill="none" stroke="#A8781F" stroke-width="0.8"/>

    ${textPath(serif, eventName(), W / 2, 122, 48, "#2B2118", 1)}
    ${textPath(mono, "ADMIT ONE", W / 2, 168, 17, "#A8781F", 6)}

    <line x1="200" y1="200" x2="${W - 200}" y2="200" stroke="#A8781F" stroke-width="1"/>

    <rect x="${(W - QR_SIZE) / 2 - 14}" y="${QR_TOP - 14}" width="${QR_SIZE + 28}" height="${QR_SIZE + 28}" fill="#FFFDF8" stroke="#D9CCB4" stroke-width="1"/>

    ${textPath(serifItalic, guest.name, W / 2, nameY, nameSize, "#2B2118")}
    ${textPath(mono, "THIS TICKET ADMITS ONE PERSON", W / 2, nameY + 42, 15, "#8A7B6C", 3)}

    <line x1="200" y1="${H - 116}" x2="${W - 200}" y2="${H - 116}" stroke="#A8781F" stroke-width="1"/>
    ${textPath(mono, guest.code, W / 2, H - 72, 19, "#8A7B6C", 5)}
  </svg>`;

  return sharp(Buffer.from(svg))
    .composite([{ input: qr, top: QR_TOP, left: (W - QR_SIZE) / 2 }])
    .png()
    .toBuffer();
}
