import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["mongodb"],
  // ship the bundled ticket fonts with serverless functions
  outputFileTracingIncludes: {
    "/**": ["./assets/fonts/*.ttf"],
  },
};

export default nextConfig;
