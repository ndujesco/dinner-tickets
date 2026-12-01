import type { Metadata } from "next";
import { EVENT } from "./event";

export const eventDescription = `${EVENT.name} at ${EVENT.church}, ${EVENT.address}. ${EVENT.date}, ${EVENT.arrival}. ${EVENT.description}`;

export const eventOpenGraph = {
  type: "website",
  url: "/",
  locale: "en_NG",
  siteName: EVENT.name,
  title: EVENT.name,
  description: eventDescription,
  images: [{
    url: "/opengraph-image",
    width: 1200,
    height: 630,
    alt: `${EVENT.name}: ${EVENT.date}, ${EVENT.church}, ${EVENT.address}`,
  }],
} satisfies Metadata["openGraph"];

export const eventTwitter = {
  card: "summary_large_image",
  title: EVENT.name,
  description: eventDescription,
  images: [{ url: "/twitter-image", alt: eventOpenGraph.images[0].alt }],
} satisfies Metadata["twitter"];
