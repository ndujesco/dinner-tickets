import { brandIconImage } from "@/lib/brand-images";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default async function AppleIcon() {
  return new Response(new Uint8Array(await brandIconImage(size.width)), {
    headers: { "Content-Type": contentType },
  });
}
