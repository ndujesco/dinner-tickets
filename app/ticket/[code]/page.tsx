import type { Metadata } from "next";
import { getGuestByCode } from "@/lib/db";
import { EVENT, formatPrice, TICKET_TYPES } from "@/lib/event";
import { appUrl } from "@/lib/ticket";
import ShareButtons from "./share-buttons";

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const code = (await params).code.toUpperCase();
  const guest = await getGuestByCode(code);
  const event = EVENT.name;
  if (!guest) return { title: `${event} ticket` };

  const title = `${event}: ticket for ${guest.name}`;
  const description = `${TICKET_TYPES[guest.type].label}. Show this QR code at the entrance. It admits one person.`;
  const image = `${appUrl()}/api/ticket/${code}/image`;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: [{ url: image, width: 720, height: 1040 }],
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
          <p className="text-xs tracking-[0.35em] text-gold">TICKET</p>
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
          <p className="text-xs tracking-[0.35em] text-gold">✦ YOUR TICKET ✦</p>
          <h1 className="mt-2 font-display text-3xl">{EVENT.name}</h1>
          <p className="mt-1 font-display text-lg text-ivory/80 italic">{EVENT.theme}</p>
          <p className="mt-1 text-xs tracking-[0.2em] text-gold uppercase">{EVENT.date}</p>
          <p className="mt-2 text-sm text-ivory/80">{EVENT.venue} · {EVENT.arrival}</p>
          <p className="mt-3 inline-flex rounded-full border border-ivory/40 bg-leaf px-4 py-1.5 text-sm font-medium">
            {TICKET_TYPES[guest.type].label} · {formatPrice(TICKET_TYPES[guest.type].price)}
          </p>
          <p className="mt-2 text-sm text-ivory/70">
            Show this at the entrance. It will be scanned once, and it admits one person.
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/ticket/${guest.code}/image`}
            alt={`${EVENT.name} ${TICKET_TYPES[guest.type].label} for ${guest.name}`}
            className="mt-6 w-full border border-ivory/20"
            width={720}
            height={1040}
          />
          <ShareButtons code={guest.code} />
        </div>
      )}
    </main>
  );
}
