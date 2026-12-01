"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { EventMark } from "@/app/components/brand";
import { Icon } from "@/app/components/ui-icon";
import { useCallback, useEffect, useRef, useState } from "react";
import { EVENT, TICKET_TYPES, type TicketType } from "@/lib/event";

type Result = {
  status: "ok" | "already" | "not_found";
  guest?: {
    name: string;
    checkedInAt: string | null;
    type: TicketType;
  };
};

const RESULT_MS = 2400;

export default function ScanPage() {
  const router = useRouter();
  const [scanError, setScanError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [cameraError, setCameraError] = useState("");
  const [manual, setManual] = useState("");
  const [count, setCount] = useState(0);
  const busyRef = useRef(false);
  const lastRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });

  const verify = useCallback(async (raw: string) => {
    // Ignore re-reads of the same code while it's still on screen.
    const now = Date.now();
    if (busyRef.current) return;
    if (lastRef.current.code === raw && now - lastRef.current.at < 5000) return;
    busyRef.current = true;
    lastRef.current = { code: raw, at: now };

    setScanError("");
    try {
      const res = await fetch("/api/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: raw }),
      });
      if (res.status === 401) {
        router.replace("/login");
        busyRef.current = false;
        return;
      }
      if (!res.ok) throw new Error("Could not check this pass. Please try again.");
      const data: Result = await res.json();
      setResult(data);
      if (data.status === "ok") setCount((c) => c + 1);
      if (navigator.vibrate) {
        navigator.vibrate(data.status === "ok" ? 80 : [80, 60, 80]);
      }
      setTimeout(() => {
        setResult(null);
        busyRef.current = false;
      }, RESULT_MS);
    } catch (error) {
      setScanError(error instanceof Error ? error.message : "Check your connection and try again.");
      busyRef.current = false;
      lastRef.current = { code: "", at: 0 };
    }
  }, [router]);

  useEffect(() => {
    let scanner: { stop: () => Promise<void>; clear: () => void } | null = null;
    let cancelled = false;

    (async () => {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        const s = new Html5Qrcode("reader");
        if (cancelled) return;
        await s.start(
          { facingMode: "environment" },
          { fps: 12, qrbox: (w, h) => ({ width: Math.min(w, h) * 0.72, height: Math.min(w, h) * 0.72 }) },
          (text) => verify(text),
          () => {}
        );
        if (cancelled) {
          await s.stop();
          s.clear();
          return;
        }
        scanner = s;
      } catch {
        if (cancelled) return;
        setCameraError(
          "Could not open the camera. Allow camera access (the page must be on HTTPS or localhost), or type the ticket code below."
        );
      }
    })();

    return () => {
      cancelled = true;
      scanner?.stop().then(() => scanner?.clear()).catch(() => {});
    };
  }, [verify]);

  const overlay =
    result &&
    (result.status === "ok"
      ? {
          bg: "bg-leaf",
          big: "✓ Welcome in",
          detail: result.guest?.name ?? "",
          pass: result.guest ? TICKET_TYPES[result.guest.type].label : "",
        }
      : result.status === "already"
        ? {
            bg: "bg-gold",
            big: "Already checked in",
            detail: `${result.guest?.name ?? ""} · ${result.guest?.checkedInAt?.slice(11, 16) ?? ""}`,
            pass: "",
          }
        : {
            bg: "bg-ember",
            big: "✕ Not on the list",
            detail: "This ticket is not valid for this event",
            pass: "",
          });

  return (
    <main className="event-backdrop flex min-h-dvh flex-1 flex-col text-ivory">
      <header className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-6 sm:px-8">
        <div className="flex items-center gap-3">
          <EventMark className="border border-ivory/15" />
          <div>
            <p className="eyebrow text-gold">Door check-in</p>
            <h1 className="font-display text-xl">{EVENT.name}</h1>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <p className="text-sm text-ivory/70">
            In this session: <span className="font-bold text-ivory">{count}</span>
          </p>
          <Link href="/" className="btn border border-ivory/30 text-ivory hover:border-gold">
            <Icon name="arrow" className="rotate-180" /> Guest list
          </Link>
        </div>
      </header>

      <div className="relative mx-auto w-full max-w-lg flex-1 px-5 pt-4 pb-8">
        <div
          id="reader"
          className="min-h-64 overflow-hidden rounded-2xl border border-ivory/20 bg-night/20 [&_video]:!w-full"
        />
        {cameraError && (
          <p className="mt-4 text-sm text-ivory/80">{cameraError}</p>
        )}
        {scanError && <p role="alert" className="mt-4 rounded-lg border border-gold/30 bg-gold/10 p-3 text-sm text-gold">{scanError}</p>}
        <p className="mt-4 text-center text-sm text-ivory/60">
          Point the camera at the guest’s QR code and it checks them in
          automatically.
        </p>

        <form
          className="mt-6 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (manual.trim()) {
              verify(manual.trim());
              setManual("");
            }
          }}
        >
          <input
            type="text"
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            placeholder="Or enter the ticket code"
            aria-label="Ticket code"
            className="min-w-0 w-full rounded-lg border border-ivory/25 bg-ivory/5 px-3 py-3 text-sm tracking-widest text-ivory uppercase outline-none placeholder:normal-case placeholder:tracking-normal placeholder:text-ivory/40 focus:border-gold"
          />
          <button className="btn min-h-12 bg-gold text-night hover:bg-gold/80">
            Check in
          </button>
        </form>
      </div>

      {overlay && (
        <div
          className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 ${overlay.bg} px-6 text-center`}
          role="status"
        >
          <p className={`text-5xl font-bold drop-shadow-sm ${result?.status === "already" ? "text-night" : "text-white"}`}>
            {overlay.big}
          </p>
          <p className={`font-display text-3xl italic ${result?.status === "already" ? "text-night" : "text-white/95"}`}>
            {overlay.detail}
          </p>
          {overlay.pass && (
            <div className="mt-2 rounded-md bg-white px-6 py-4 shadow-lg">
              <p className="text-3xl font-bold tracking-wide text-wine">
                {overlay.pass}
              </p>
              <p className="mt-1 text-lg font-medium text-ink">
                Admits one person
              </p>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
