import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getGuestByCode } from "@/lib/db";
import { EVENT, formatPrice, TICKET_TYPES } from "@/lib/event";
import { eventOpenGraph, eventTwitter } from "@/lib/metadata";
import { EventWordmark } from "@/app/components/brand";
import ShareButtons from "./share-buttons";

type Props = { params: Promise<{ code: string }> };
const getTicket = cache(getGuestByCode);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const code = (await params).code.toUpperCase();
  const guest = await getTicket(code);
  if (!guest) return { title: "Ticket unavailable" };

  const pass = TICKET_TYPES[guest.type];
  const title = `${pass.label} for ${guest.name}`;
  const shareTitle = `${EVENT.name} · ${pass.label}`;
  const description = `${pass.label} for ${EVENT.name}. ${EVENT.date}, ${EVENT.arrival}, ${EVENT.venue}, ${EVENT.address}. Each pass admits one person.`;
  return {
    title,
    description,
    alternates: { canonical: `/ticket/${code}` },
    robots: { index: false, follow: false },
    openGraph: { ...eventOpenGraph, title: shareTitle, description, url: `/ticket/${code}` },
    twitter: { ...eventTwitter, title: shareTitle, description },
  };
}

export default async function TicketPage({ params }: Props) {
  const code = (await params).code.toUpperCase();
  const guest = await getTicket(code);
  if (!guest) notFound();
  const pass = TICKET_TYPES[guest.type];

  return (
    <main className="event-backdrop flex min-h-dvh flex-1 flex-col items-center px-5 py-9 text-ivory sm:py-14">
      <div className="w-full max-w-sm text-center">
        <p className="eyebrow mb-5 text-gold">Your pass to a little Christmas joy</p>
        <EventWordmark />
        <p className="mt-5 text-sm leading-6 text-ivory/70">One guest. One scan. A whole evening of memories.</p>
        <figure className="mt-7">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/ticket/${guest.code}/image`}
            alt={`${EVENT.name} ${pass.label} for ${guest.name}. Show this QR code at the entrance.`}
            className="w-full rounded-xl border border-ivory/15 shadow-xl shadow-night/20" width={720} height={1040} />
          <figcaption className="mt-6">
            <p className="text-sm font-medium">{pass.label} <span className="px-1 text-ivory/40">/</span> {formatPrice(pass.price)}</p>
            <p className="mt-2 text-xs leading-6 text-ivory/65">{EVENT.date} · {EVENT.arrival}<br />{EVENT.church} · {EVENT.address}</p>
          </figcaption>
        </figure>
        <ShareButtons code={guest.code} />
        <p className="mt-6 text-xs leading-6 text-ivory/50">Keep your pass ready at the entrance. Each QR code admits one person and can be used once.</p>
      </div>
    </main>
  );
}
