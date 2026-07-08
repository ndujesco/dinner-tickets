import { getGuestByCode } from "@/lib/db";
import { eventName } from "@/lib/ticket";
import ShareButtons from "./share-buttons";

export default async function TicketPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const code = (await params).code.toUpperCase();
  const guest = await getGuestByCode(code);

  return (
    <main className="flex min-h-dvh flex-1 flex-col items-center justify-center bg-night px-4 py-10 text-ivory">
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
          <p className="text-xs tracking-[0.35em] text-brass">YOUR TICKET</p>
          <h1 className="mt-2 font-display text-3xl">{eventName()}</h1>
          <p className="mt-1 text-sm text-ivory/70">
            Show this at the entrance — it will be scanned once, and it admits
            one person.
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/ticket/${guest.code}/image`}
            alt={`Dinner ticket for ${guest.name}`}
            className="mt-6 w-full border border-ivory/20"
            width={720}
            height={1000}
          />
          <ShareButtons code={guest.code} name={guest.name} />
        </div>
      )}
    </main>
  );
}
