import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  // Let sharing crawlers read page metadata. Pages themselves carry noindex.
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/scan"] } };
}
