import type { Metadata } from "next";
import { getGuestByCode } from "@/lib/db";
import { EVENT } from "@/lib/event";
import { appUrl } from "@/lib/ticket";
import ShareButtons from "./share-buttons";

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const code = (await params).code.toUpperCase();
  const guest = await getGuestByCode(code);
  const event = EVENT.name;
  if (!guest) return { title: `${event} ticket` };

  const title = `${event}: ticket for ${guest.name}`;
  const description =
    guest.type === "table"
      ? "Show this QR code at the entrance. It admits a table of six."
      : "Show this QR code at the entrance. It admits one person.";
  const image = `${appUrl()}/api/ticket/${code}/image`;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: [{ url: image, width: 720, height: 1000 }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function TicketPage({ params }: Props) {
  const code = (await params).code.toUpperCase();
  const guest = await getGuestByCode(code);

  return (
    <main className="starfield flex min-h-dvh flex-1 flex-col items-center justify-center px-4 py-10 text-ivory">
      {!guest ? (
        <div className="max-w-sm text-center">
          <p className="text-xs tracking-[0.35em] text-brass">TICKET</p>
          <h1 className="mt-2 font-display text-3xl">
            This ticket could not be found
          </h1>
          <p className="mt-3 text-sm text-ivory/70">
            The link may be incomplete, or the ticket may have been removed.
            Please contact the organising team with your payment details.
          </p>
        </div>
      ) : (
        <div className="w-full max-w-sm text-center">
          <p className="text-xs tracking-[0.35em] text-brass">✦ YOUR TICKET ✦</p>
          <h1 className="mt-2 font-display text-3xl">{EVENT.name}</h1>
          <p className="font-display text-lg text-ivory/80 italic">{EVENT.theme}</p>
          <p className="mt-1 text-xs tracking-[0.2em] text-brass uppercase">{EVENT.date}</p>
          <p className="mt-2 text-sm text-ivory/70">
            {guest.type === "table"
              ? "Show this at the entrance. It will be scanned once, and your table receives six hand tags for entry."
              : "Show this at the entrance. It will be scanned once, and it admits one person."}
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/ticket/${guest.code}/image`}
            alt={`Dinner ticket for ${guest.name}`}
            className="mt-6 w-full border border-ivory/20"
            width={720}
            height={1000}
          />
          <ShareButtons code={guest.code} />
        </div>
      )}
    </main>
  );
}
