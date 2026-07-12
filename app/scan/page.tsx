"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { EVENT } from "@/lib/event";

type Result = {
  status: "ok" | "already" | "not_found";
  guest?: {
    name: string;
    checkedInAt: string | null;
    type?: "individual" | "table";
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

  async function verify(raw: string) {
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
      // tables stay on screen longer so the steward can hand out the 6 tags
      const ms =
        data.status === "ok" && data.guest?.type === "table" ? 4500 : RESULT_MS;
      setTimeout(() => {
        setResult(null);
        busyRef.current = false;
      }, ms);
    } catch {
      busyRef.current = false;
    }
  }

  const verifyRef = useRef(verify);
  verifyRef.current = verify;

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
          (text) => verifyRef.current(text),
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
  }, []);

  const overlay =
    result &&
    (result.status === "ok"
      ? {
          bg: "bg-leaf",
          big: "✓ Welcome in",
          detail: result.guest?.name ?? "",
          table: result.guest?.type === "table",
        }
      : result.status === "already"
        ? {
            bg: "bg-brass",
            big: "Already checked in",
            detail: `${result.guest?.name ?? ""} · ${result.guest?.checkedInAt?.slice(11, 16) ?? ""}`,
            table: false,
          }
        : {
            bg: "bg-ember",
            big: "✕ Not on the list",
            detail: "This ticket is not valid for this event",
            table: false,
          });

  return (
    <main className="starfield flex min-h-dvh flex-1 flex-col text-ivory">
      <header className="flex items-center justify-between px-4 py-3">
        <div>
          <p className="text-[10px] tracking-[0.35em] text-brass">✦ DOOR CHECK-IN</p>
          <h1 className="font-display text-xl">
            {EVENT.name}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <p className="text-sm text-ivory/70">
            In this session: <span className="font-bold text-ivory">{count}</span>
          </p>
          <Link href="/" className="btn border border-ivory/30 text-ivory hover:border-brass">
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
            className="w-full rounded-xs border border-ivory/30 bg-transparent px-3 py-2 text-sm tracking-widest text-ivory uppercase outline-none placeholder:normal-case placeholder:tracking-normal placeholder:text-ivory/40 focus:border-brass"
          />
          <button className="btn bg-brass text-night hover:bg-brass/80">
            Check in
          </button>
        </form>
      </div>

      {overlay && (
        <div
          className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 ${overlay.bg} px-6 text-center`}
          role="status"
        >
          <p className="text-5xl font-bold text-white drop-shadow-sm">
            {overlay.big}
          </p>
          <p className="font-display text-3xl text-white/95 italic">
            {overlay.detail}
          </p>
          {overlay.table && (
            <div className="mt-2 rounded-md bg-white px-6 py-4 shadow-lg">
              <p className="text-3xl font-bold tracking-wide text-wine">
                TABLE FOR 6
              </p>
              <p className="mt-1 text-lg font-medium text-ink">
                Give the table holder 6 hand tags
              </p>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
