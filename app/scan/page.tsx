"use client";

import Link from "next/link";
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

    try {
      const res = await fetch("/api/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: raw }),
      });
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
    } catch {
      busyRef.current = false;
    }
  }, []);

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
        scanner = s;
      } catch {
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
    <main className="starfield flex min-h-dvh flex-1 flex-col text-ivory">
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div>
          <p className="text-[10px] tracking-[0.35em] text-gold">✦ DOOR CHECK-IN</p>
          <h1 className="font-display text-xl">
            {EVENT.name}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <p className="text-sm text-ivory/70">
            In this session: <span className="font-bold text-ivory">{count}</span>
          </p>
          <Link href="/" className="btn border border-ivory/30 text-ivory hover:border-gold">
            Guest list
          </Link>
        </div>
      </header>

      <div className="relative mx-auto w-full max-w-lg flex-1 px-4 pb-6">
        <div
          id="reader"
          className="overflow-hidden rounded-md border border-ivory/20 [&_video]:!w-full"
        />
        {cameraError && (
          <p className="mt-4 text-sm text-ivory/80">{cameraError}</p>
        )}
        <p className="mt-3 text-center text-sm text-ivory/60">
          Point the camera at the guest’s QR code and it checks them in
          automatically.
        </p>

        <form
          className="mt-5 flex gap-2"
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
            placeholder="Or type the ticket code (e.g. K7WQ2M9XAB)"
            aria-label="Ticket code"
            className="w-full rounded-xs border border-ivory/30 bg-transparent px-3 py-2 text-sm tracking-widest text-ivory uppercase outline-none placeholder:normal-case placeholder:tracking-normal placeholder:text-ivory/40 focus:border-gold"
          />
          <button className="btn bg-gold text-night hover:bg-gold/80">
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
