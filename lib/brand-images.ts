import sharp from "sharp";
import { loadFonts, sparkle, textPath } from "./artwork";
import { EVENT, formatPrice, TICKET_TYPES } from "./event";

/** General share artwork: contains event details, never a guest name or QR. */
export async function eventPreviewImage(): Promise<Buffer> {
  const { serif, serifItalic, mono } = loadFonts();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    <rect width="1200" height="630" fill="#741320"/>
    <path d="M1200 0H1000L1200 200Z" fill="#214B35"/>
    <rect x="24" y="24" width="1152" height="582" rx="22" fill="none" stroke="#D9B764" stroke-opacity="0.6"/>
    ${textPath(mono, EVENT.church.toUpperCase(), 600, 76, 15, "#ECDAB0", 3, 1000)}
    ${sparkle(430, 127, 14, "#D9B764")}
    ${textPath(serif, "DECEMBER", 430, 198, 32, "#FCF6E9", 12, 720)}
    ${textPath(serif, "UNSCRIPTED", 430, 300, 112, "#FCF6E9", 0, 730)}
    ${textPath(serifItalic, "Connect, laugh, create memories.", 430, 360, 32, "#ECDAB0", 0, 700)}
    ${textPath(serifItalic, "Share love. Celebrate Christmas.", 430, 400, 32, "#ECDAB0", 0, 700)}
    <rect x="863" y="123" width="264" height="306" rx="20" fill="#FCF6E9"/>
    ${textPath(mono, "SUNDAY", 995, 166, 15, "#214B35", 4, 220)}
    ${textPath(mono, "27", 995, 280, 100, "#214B35", 0, 220)}
    ${textPath(mono, "DECEMBER 2026", 995, 326, 17, "#25301E", 1, 230)}
    ${textPath(mono, EVENT.arrival.toUpperCase(), 995, 374, 15, "#741320", 0, 230)}
    <line x1="74" y1="468" x2="1126" y2="468" stroke="#D9B764" stroke-opacity="0.4"/>
    ${Object.values(TICKET_TYPES).map((pass, i) => `
      ${textPath(mono, pass.label.toUpperCase(), 250 + i * 350, 508, 15, "#ECDAB0", 1, 310)}
      ${textPath(serif, formatPrice(pass.price), 250 + i * 350, 548, 36, "#FCF6E9", 0, 310)}
    `).join("")}
    ${textPath(mono, `${EVENT.venue} · ${EVENT.address}`, 600, 584, 13, "#ECDAB0", 0, 1000)}
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

export async function brandIconImage(size: number): Promise<Buffer> {
  const { serif } = loadFonts();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">
    <rect width="512" height="512" rx="112" fill="#741320"/>
    <path d="M512 0H320L512 192Z" fill="#214B35"/>
    <rect x="24" y="24" width="464" height="464" rx="90" fill="none" stroke="#D9B764" stroke-width="4"/>
    ${sparkle(256, 112, 23, "#D9B764")}
    ${textPath(serif, "DU", 256, 351, 250, "#FCF6E9", -4, 390)}
  </svg>`;
  return sharp(Buffer.from(svg)).resize(size, size).png().toBuffer();
}
