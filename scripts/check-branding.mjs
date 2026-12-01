import assert from "node:assert/strict";
import sharp from "sharp";

const origin = process.env.CHECK_URL || "http://127.0.0.1:3000";
const response = await fetch(new URL("/login", origin), {
  redirect: "manual",
  headers: { "User-Agent": "WhatsApp/2.24.6.77 A" },
});
assert.equal(response.status, 200, "The sign-in page must be public");
const html = await response.text();
const head = html.split("</head>")[0];
const tags = [...head.matchAll(/<meta\b[^>]*>/g)].map(([tag]) => Object.fromEntries(
  [...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, key, value]) => [key, value])
));
const meta = (name) => tags.find((tag) => tag.name === name || tag.property === name)?.content;
assert.match(html, /<title>Team access \| December Unscripted<\/title>/);
assert.equal(meta("og:site_name"), "December Unscripted");
assert.equal(meta("og:title"), "December Unscripted");
assert.equal(meta("og:type"), "website");
const graphUrl = new URL(meta("og:url"));
assert.equal(graphUrl.pathname, "/login");
if (process.env.APP_URL) assert.equal(graphUrl.origin, new URL(process.env.APP_URL).origin);
assert.equal(meta("twitter:title"), "December Unscripted");
assert.equal(meta("twitter:card"), "summary_large_image");
assert.match(meta("description"), /27th December 2026/);
assert.match(meta("robots"), /noindex/);
assert.doesNotMatch(html, /Starlight|Shining a light on excellence|Glitz and glam/);

for (const [name, width, height] of [
  ["opengraph-image", 1200, 630], ["twitter-image", 1200, 630],
  ["icon", 64, 64], ["apple-icon", 180, 180],
]) {
  const image = await fetch(new URL(`/${name}`, origin), { redirect: "manual" });
  assert.equal(image.status, 200, `${name} must load without signing in`);
  assert.match(image.headers.get("content-type"), /image\/png/);
  const metadata = await sharp(Buffer.from(await image.arrayBuffer())).metadata();
  assert.equal(metadata.width, width);
  assert.equal(metadata.height, height);
}
for (const name of ["og:image", "twitter:image"]) {
  const url = new URL(meta(name));
  assert.match(url.pathname, /\/(opengraph-image|twitter-image)$/);
  assert.ok(!url.pathname.startsWith("/api/ticket/"), "A share preview must not contain a personal QR ticket");
  if (process.env.APP_URL) assert.equal(url.origin, new URL(process.env.APP_URL).origin);
}
const canonical = html.match(/<link[^>]+rel="canonical"[^>]+href="([^"]+)"/)?.[1];
assert.ok(canonical, "The sign-in page needs a canonical URL");
assert.equal(new URL(canonical).pathname, "/login");
if (process.env.APP_URL) assert.equal(new URL(canonical).origin, new URL(process.env.APP_URL).origin);
const robots = await fetch(new URL("/robots.txt", origin), { redirect: "manual" });
assert.equal(robots.status, 200);
assert.match(await robots.text(), /Disallow: \/api\//);
console.log("Branding checks passed: titles, descriptions, canonical URL, social cards, public preview images, icons and indexing rules.");
