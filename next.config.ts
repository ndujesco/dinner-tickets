import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["mongodb", "sharp"],
  // Native libvips is loaded with dlopen; tracing JS imports alone misses it.
  outputFileTracingIncludes: {
    "/**": [
      "./assets/fonts/*.ttf",
      "./node_modules/sharp/**/*",
      "./node_modules/@img/sharp-*/**/*",
    ],
  },
};

export default nextConfig;
