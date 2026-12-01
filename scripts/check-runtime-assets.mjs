import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const platform =
  process.platform === "linux" && fs.existsSync("/etc/alpine-release")
    ? "linuxmusl"
    : process.platform;
const suffix = `${platform}-${process.arch}`;
for (const route of ["api/ticket/[code]/image", "api/guests/[id]/send-email"]) {
  const tracePath = path.resolve(`.next/server/app/${route}/route.js.nft.json`);
  const trace = JSON.parse(fs.readFileSync(tracePath, "utf8"));
  const files = trace.files.map((file) =>
    path.resolve(path.dirname(tracePath), file),
  );
  const binding = files.filter(
    (file) => file.includes(`/@img/sharp-${suffix}/`) && file.endsWith(".node"),
  );
  const libraries = files.filter((file) =>
    file.includes(`/@img/sharp-libvips-${suffix}/lib/`),
  );
  assert.ok(
    binding.length,
    `${route}: missing native Sharp binding in deployment trace`,
  );
  assert.ok(
    libraries.some((file) => /\.(?:so(?:\.|$)|dylib$|dll$)/.test(file)),
    `${route}: missing native libvips library in deployment trace`,
  );
  for (const file of [...binding, ...libraries])
    assert.ok(fs.existsSync(file), `Missing runtime asset: ${file}`);
}
console.log(
  `Runtime traces contain Sharp and libvips native assets for ${suffix}.`,
);
