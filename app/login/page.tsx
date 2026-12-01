"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { EVENT, formatPrice, TICKET_TYPES } from "@/lib/event";
import { EventMark, EventWordmark } from "@/app/components/brand";
import { Icon } from "@/app/components/ui-icon";

export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error ?? "Could not sign in");
      }
      router.replace("/");
      router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="event-backdrop flex min-h-dvh flex-1 items-center justify-center p-4 sm:p-8">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-ivory/15 shadow-2xl shadow-night/15 md:grid-cols-[1.15fr_1fr]">
        <section className="flex flex-col bg-wine-deep/30 px-7 py-9 text-ivory sm:p-12">
          <div className="flex items-center gap-3">
            <EventMark className="border border-ivory/20" />
            <p className="max-w-48 text-[10px] leading-5 tracking-[0.16em] uppercase">{EVENT.church}<br /><span className="text-ivory/55">Alagbado, Lagos</span></p>
          </div>
          <div className="my-9 sm:my-12">
            <EventWordmark />
            <p className="mt-6 max-w-sm text-sm leading-7 text-ivory/75">{EVENT.description}</p>
          </div>
          <div className="mt-auto grid grid-cols-2 gap-5 border-t border-ivory/15 pt-6">
            <div><p className="eyebrow text-gold">When</p><p className="mt-2 text-sm">27 December 2026</p><p className="mt-1 text-xs text-ivory/60">{EVENT.arrival}</p></div>
            <div><p className="eyebrow text-gold">Where</p><p className="mt-2 text-sm">{EVENT.venue}</p><p className="mt-1 text-xs text-ivory/60">{EVENT.address}</p></div>
          </div>
        </section>
        <section className="flex flex-col justify-center bg-card px-7 py-9 sm:p-12">
          <p className="eyebrow text-leaf">Team access</p>
          <h2 className="mt-3 font-display text-4xl">Welcome back.</h2>
          <p className="mt-3 max-w-xs text-sm leading-6 text-faint">Manage passes, send tickets and welcome your guests.</p>
          <form onSubmit={submit} className="mt-8">
            <label htmlFor="team-password" className="block text-sm font-medium text-soft">Team password</label>
            <input id="team-password" type="password" className="field mt-2 min-h-12" value={password}
              onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required
              aria-invalid={Boolean(error)} aria-describedby={error ? "login-error" : undefined} />
            {error && <p id="login-error" role="alert" className="mt-3 text-sm text-ember">{error}</p>}
            <button className="btn-wine mt-4 min-h-12 w-full" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}<Icon name="arrow" />
            </button>
          </form>
          <div className="mt-9 border-t border-line pt-6">
            <p className="eyebrow text-faint">This year’s passes</p>
            <dl className="mt-4 space-y-3">
              {Object.values(TICKET_TYPES).map((pass) => (
                <div key={pass.label} className="flex items-center justify-between gap-3 text-sm">
                  <dt className="text-soft">{pass.label}</dt><dd className="font-medium text-leaf">{formatPrice(pass.price)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </div>
    </main>
  );
}
