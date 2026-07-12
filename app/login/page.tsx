"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { EVENT } from "@/lib/event";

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
    <main className="flex flex-1 items-center justify-center p-6">
      <form
        onSubmit={submit}
        className="brass-edge w-full max-w-sm border border-line bg-card p-8 shadow-lg shadow-ink/10"
      >
        <p className="text-center text-xs tracking-[0.35em] text-brass">
          ✦ GUEST LIST ✦
        </p>
        <h1 className="mt-3 text-center font-display text-3xl">
          {EVENT.name}
        </h1>
        <p className="mt-1 text-center font-display text-base text-faint italic">
          {EVENT.theme}
        </p>
        <label className="mt-8 block text-sm font-medium text-soft">
          Team password
          <input
            type="password"
            className="field mt-1.5"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
            required
          />
        </label>
        {error && <p className="mt-3 text-sm text-ember">{error}</p>}
        <button className="btn-wine mt-6 w-full py-2.5" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </main>
  );
}
