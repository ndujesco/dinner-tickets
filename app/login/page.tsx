"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { EVENT, formatPrice, TICKET_TYPES } from "@/lib/event";

export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (res.ok) {
      router.replace("/");
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Could not sign in");
      setBusy(false);
    }
  }

  return (
    <main className="starfield flex min-h-dvh flex-1 items-center justify-center px-5 py-10">
      <form
        onSubmit={submit}
        className="w-full max-w-md overflow-hidden border border-brass/70 bg-card shadow-2xl shadow-night/30"
      >
        <div className="border-b-2 border-brass bg-wine-deep px-5 py-8 text-center text-ivory sm:px-8">
          <p className="text-[10px] tracking-[0.16em] text-ivory/80 uppercase">{EVENT.church}</p>
          <p className="mt-5 text-lg text-brass" aria-hidden>✦</p>
          <h1 className="mt-2 font-display uppercase">
            <span className="block text-xl tracking-[0.35em]">December</span>
            <span className="block text-5xl leading-tight sm:text-6xl">Unscripted</span>
          </h1>
          <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-ivory/85">{EVENT.description}</p>
          <p className="mt-5 text-xs font-bold tracking-wide uppercase">{EVENT.date} · {EVENT.arrival}</p>
          <p className="mt-1 text-xs text-ivory/75">{EVENT.venue} · {EVENT.address}</p>
        </div>
        <div className="px-6 py-7 sm:px-8">
          <p className="text-center text-[11px] font-bold tracking-[0.25em] text-leaf uppercase">
            Guest list & check-in
          </p>
          <label className="mt-5 block text-sm font-medium text-soft">
            Team password
            <input
              type="password"
              className="field mt-1.5"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              autoFocus
              required
            />
          </label>
          {error && <p className="mt-3 text-sm text-ember">{error}</p>}
          <button className="btn-wine mt-5 w-full py-3" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
          <div className="mt-6 grid grid-cols-3 gap-2 border-t border-line pt-5 text-center">
            {Object.values(TICKET_TYPES).map((pass) => (
              <div key={pass.label}>
                <p className="font-display text-2xl font-bold text-leaf">{formatPrice(pass.price)}</p>
                <p className="mt-1 text-[10px] font-medium text-soft uppercase">{pass.label}</p>
              </div>
            ))}
          </div>
        </div>
      </form>
    </main>
  );
}
