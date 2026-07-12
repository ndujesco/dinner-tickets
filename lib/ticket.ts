import path from "path";
import QRCode from "qrcode";
import sharp from "sharp";
import * as fontkit from "fontkit";
import type { Font } from "fontkit";

import { EVENT } from "./event";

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

/** A four point sparkle (✦) drawn with concave curves. */
function sparkle(cx: number, cy: number, r: number, fill: string): string {
  const k = r * 0.18;
  return `<path d="M ${cx} ${cy - r} Q ${cx + k} ${cy - k} ${cx + r} ${cy} Q ${cx + k} ${cy + k} ${cx} ${cy + r} Q ${cx - k} ${cy + k} ${cx - r} ${cy} Q ${cx - k} ${cy - k} ${cx} ${cy - r} Z" fill="${fill}"/>`;
}

const W = 720;
const H = 1000;
const QR_SIZE = 380;
const QR_TOP = 248;

/**
 * Renders the guest's ticket as a "place card" PNG: event name, QR code,
 * the guest's name, and the ticket code.
 */
export async function ticketImage(guest: {
  name: string;
  code: string;
  type?: "individual" | "table";
}): Promise<Buffer> {
  const isTable = guest.type === "table";
  const qr = await QRCode.toBuffer(ticketUrl(guest.code), {
    width: QR_SIZE,
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: "#2B2118", light: "#FFFDF8" },
  });

  const { serif, serifItalic, mono } = loadFonts();
  const nameSize =
    guest.name.length > 26 ? 32 : guest.name.length > 18 ? 40 : 46;
  const nameY = QR_TOP + QR_SIZE + 88;

  const svg = `
  <svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${W}" height="${H}" fill="#F7F2E9"/>
    <rect x="26" y="26" width="${W - 52}" height="${H - 52}" fill="none" stroke="#A8781F" stroke-width="2"/>
    <rect x="38" y="38" width="${W - 76}" height="${H - 76}" fill="none" stroke="#A8781F" stroke-width="0.8"/>

    ${textPath(serif, EVENT.name, W / 2, 114, 46, "#2B2118", 1)}
    ${textPath(serifItalic, EVENT.theme, W / 2, 152, 21, "#8A7B6C")}
    ${textPath(mono, isTable ? "TABLE FOR SIX" : "ADMIT ONE", W / 2, 194, 16, isTable ? "#7A2733" : "#A8781F", 6)}

    <line x1="200" y1="216" x2="${W - 200}" y2="216" stroke="#A8781F" stroke-width="1"/>
    ${sparkle(178, 216, 9, "#A8781F")}
    ${sparkle(W - 178, 216, 9, "#A8781F")}

    <rect x="${(W - QR_SIZE) / 2 - 14}" y="${QR_TOP - 14}" width="${QR_SIZE + 28}" height="${QR_SIZE + 28}" fill="#FFFDF8" stroke="#D9CCB4" stroke-width="1"/>

    ${textPath(serifItalic, guest.name, W / 2, nameY, nameSize, "#2B2118")}
    ${textPath(mono, isTable ? "THIS TICKET ADMITS A TABLE OF SIX" : "THIS TICKET ADMITS ONE PERSON", W / 2, nameY + 38, 14, "#8A7B6C", 3)}

    ${textPath(mono, EVENT.date.toUpperCase(), W / 2, nameY + 86, 15, "#A8781F", 2)}
    ${textPath(mono, `${EVENT.dress.toUpperCase()} · ${EVENT.arrival.toUpperCase()}`, W / 2, nameY + 112, 12, "#8A7B6C", 1)}

    <line x1="200" y1="${H - 108}" x2="${W - 200}" y2="${H - 108}" stroke="#A8781F" stroke-width="1"/>
    ${sparkle(178, H - 108, 9, "#A8781F")}
    ${sparkle(W - 178, H - 108, 9, "#A8781F")}
    ${textPath(mono, guest.code, W / 2, H - 66, 19, "#8A7B6C", 5)}
  </svg>`;

  return sharp(Buffer.from(svg))
    .composite([{ input: qr, top: QR_TOP, left: (W - QR_SIZE) / 2 }])
    .png()
    .toBuffer();
}
