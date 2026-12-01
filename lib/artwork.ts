import path from "path";
import * as fontkit from "fontkit";
import type { Font } from "fontkit";

/*
 * All text on the ticket is converted to vector paths with bundled fonts,
 * so the image looks the same on every machine. SVG <text> depends on the
 * host's installed fonts and silently drops text on bare servers.
 */
let fonts: { serif: Font; serifItalic: Font; mono: Font } | null = null;

export function loadFonts() {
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

export function textPath(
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
export function sparkle(cx: number, cy: number, r: number, fill: string): string {
  const k = r * 0.18;
  return `<path d="M ${cx} ${cy - r} Q ${cx + k} ${cy - k} ${cx + r} ${cy} Q ${cx + k} ${cy + k} ${cx} ${cy + r} Q ${cx - k} ${cy + k} ${cx - r} ${cy} Q ${cx - k} ${cy - k} ${cx} ${cy - r} Z" fill="${fill}"/>`;
}

