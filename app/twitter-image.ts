import { eventPreviewImage } from "@/lib/brand-images";
import { EVENT } from "@/lib/event";

export const alt = `${EVENT.name} — ${EVENT.date}, ${EVENT.church}, ${EVENT.address}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function TwitterImage() {
  return new Response(new Uint8Array(await eventPreviewImage()), {
    headers: { "Content-Type": contentType },
  });
}
