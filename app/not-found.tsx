import Link from "next/link";
import { EVENT } from "@/lib/event";

export default function NotFound() {
  return (
    <main className="event-backdrop flex min-h-dvh flex-1 items-center justify-center px-6 text-ivory">
      <div className="max-w-sm text-center">
        <p className="eyebrow text-gold">{EVENT.name}</p>
        <h1 className="mt-5 font-display text-4xl">We couldn’t find that page.</h1>
        <p className="mt-4 text-sm leading-7 text-ivory/70">
          If this is a ticket link, check that you copied the whole address.
          The organising team can help you find your pass.
        </p>
        <Link href="/login" className="btn mt-7 border border-ivory/25 px-5 py-3 text-ivory">Team sign in</Link>
      </div>
    </main>
  );
}
