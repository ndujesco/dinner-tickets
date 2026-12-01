import { brandIconImage } from "@/lib/brand-images";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default async function Icon() {
  return new Response(new Uint8Array(await brandIconImage(size.width)), {
    headers: { "Content-Type": contentType },
  });
}
