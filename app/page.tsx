"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_TICKET_TYPE, EVENT, formatPrice, TICKET_TYPES, type TicketType } from "@/lib/event";
import type { Guest } from "@/lib/db";
import { ApiError, requestJson } from "@/lib/api-client";
import { EventMark } from "@/app/components/brand";
import { Icon } from "@/app/components/ui-icon";
import Dialog from "@/app/components/dialog";

const AVATAR_TONES = [
  "bg-wine/10 text-wine",
  "bg-brass/15 text-brass",
  "bg-leaf/10 text-leaf",
  "bg-ink/10 text-ink",
];

function avatarTone(id: string) {
  let h = 0;
  for (const c of id) h = (h + c.charCodeAt(0)) % AVATAR_TONES.length;
  return AVATAR_TONES[h];
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

function TypeToggle({
  value,
  onChange,
}: {
  value: TicketType;
  onChange: (v: TicketType) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-1 rounded-xl bg-ivory p-1" role="group" aria-label="Pass type">
      {(Object.keys(TICKET_TYPES) as TicketType[]).map((t) => (
        <button
          key={t}
          type="button"
          onClick={() => onChange(t)}
          aria-pressed={value === t}
          className={`btn min-h-14 flex-col gap-0.5 px-1 ${value === t ? "bg-leaf text-ivory shadow-sm" : "text-soft hover:bg-card hover:text-ink"}`}
        >
          <span className="text-xs sm:text-sm">{TICKET_TYPES[t].label}</span>
          <span className="text-xs opacity-80">{formatPrice(TICKET_TYPES[t].price)}</span>
        </button>
      ))}
    </div>
  );
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

export default function Dashboard() {
  const router = useRouter();
  const [guests, setGuests] = useState<Guest[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [tab, setTab] = useState<"list" | "in">("list");
  const [query, setQuery] = useState("");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [ticketType, setTicketType] = useState<TicketType>(DEFAULT_TICKET_TYPE);
  const [qty, setQty] = useState(1);
  const [addError, setAddError] = useState("");
  const [adding, setAdding] = useState(false);

  const [selected, setSelected] = useState<Guest | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);

  const [editing, setEditing] = useState<Guest | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editType, setEditType] = useState<TicketType>(DEFAULT_TICKET_TYPE);
  const [editError, setEditError] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [reminding, setReminding] = useState(false);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const closeSelected = useCallback(() => setSelected(null), []);
  const closeEditing = useCallback(() => setEditing(null), []);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function showToast(kind: "ok" | "err", text: string) {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ kind, text });
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }

  const failureMessage = useCallback((error: unknown, fallback: string) => {
    if (error instanceof ApiError && error.status === 401) router.replace("/login");
    return error instanceof Error ? error.message : fallback;
  }, [router]);

  const refresh = useCallback(async () => {
    try {
      const data = await requestJson<{ guests: Guest[] }>("/api/guests", { cache: "no-store" });
      if (!Array.isArray(data.guests)) throw new Error("The guest list returned an unexpected response. Please retry.");
      setGuests(data.guests);
      setLoadError("");
      setSelected((current) => current ? (data.guests.find((guest) => guest.id === current.id) ?? null) : current);
    } catch (error) {
      setLoadError(failureMessage(error, "Could not load the guest list. Please retry."));
    }
  }, [failureMessage]);

  useEffect(() => {
    const initial = setTimeout(refresh, 0);
    const interval = setInterval(refresh, 5000);
    return () => { clearTimeout(initial); clearInterval(interval); };
  }, [refresh]);

  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  async function addGuest(event: React.FormEvent) {
    event.preventDefault();
    setAdding(true);
    setAddError("");
    try {
      const data = await requestJson<{ guests: Guest[] }>("/api/guests", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, type: ticketType, qty }),
      });
      const created = data.guests;
      if (!Array.isArray(created) || !created.length) throw new Error("The app could not confirm this addition. Refresh the list before trying again.");
      setName(""); setEmail(""); setTicketType(DEFAULT_TICKET_TYPE); setQty(1);
      showToast("ok", created.length > 1
        ? `${created.length} tickets added for ${created[0].name}. Now send them.`
        : `${created[0].name} added. Now send their ticket.`);
      await refresh();
    } catch (error) {
      setAddError(failureMessage(error, "Could not add this person. Please retry."));
    } finally { setAdding(false); }
  }

  async function sendEmail(guest: Guest) {
    if (!guest.email) {
      showToast("err", `${guest.name} has no email address yet. Add one to send the ticket.`);
      openEdit(guest); return;
    }
    setSendingId(guest.id);
    try {
      await requestJson(`/api/guests/${guest.id}/send-email`, { method: "POST" });
      const count = (guests ?? []).filter((item) => item.purchaseId === guest.purchaseId).length;
      showToast("ok", count > 1 ? `One email with all ${count} tickets sent to ${guest.email}` : `Ticket emailed to ${guest.email}`);
    } catch (error) { showToast("err", failureMessage(error, "Could not send the email.")); }
    finally { setSendingId(null); await refresh(); }
  }

  function openEdit(guest: Guest) {
    setSelected(null); setEditing(guest); setEditName(guest.name);
    setEditEmail(guest.email); setEditType(guest.type); setEditError("");
  }

  async function saveEdit(event: React.FormEvent) {
    event.preventDefault();
    if (!editing) return;
    setSavingEdit(true); setEditError("");
    try {
      await requestJson(`/api/guests/${editing.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editName, email: editEmail, type: editType }),
      });
      setEditing(null); showToast("ok", "Guest details updated"); await refresh();
    } catch (error) { setEditError(failureMessage(error, "Could not save changes.")); }
    finally { setSavingEdit(false); }
  }

  async function removeGuest(guest: Guest) {
    if (!confirm(`Remove ${guest.name} from the list? Their ticket will stop working.`)) return;
    try {
      await requestJson(`/api/guests/${guest.id}`, { method: "DELETE" });
      setSelected(null); showToast("ok", `${guest.name} removed from the list`); await refresh();
    } catch (error) { showToast("err", failureMessage(error, "Could not remove this guest.")); }
  }

  async function sendReminders() {
    const emails = new Set((guests ?? []).filter((guest) => guest.email).map((guest) => guest.email));
    if (!emails.size) { showToast("err", "No guest on the list has an email address yet"); return; }
    if (!confirm(`Send a reminder email to all ${emails.size} ${emails.size === 1 ? "buyer" : "buyers"} on the list?`)) return;
    setReminding(true);
    try {
      const data = await requestJson<{ sent: number; failed: string[] }>("/api/remind", { method: "POST" });
      showToast(data.failed.length ? "err" : "ok", data.failed.length
        ? `Reminder sent to ${data.sent}; failed for ${data.failed.join(", ")}`
        : `Reminder sent to ${data.sent} ${data.sent === 1 ? "buyer" : "buyers"}`);
    } catch (error) { showToast("err", failureMessage(error, "Could not send the reminders.")); }
    finally { setReminding(false); }
  }

  async function signOut() {
    try { await requestJson("/api/logout", { method: "POST" }); router.replace("/login"); }
    catch (error) { showToast("err", failureMessage(error, "Could not sign out. Please retry.")); }
  }

  const all = guests ?? [];
  const checkedIn = all
    .filter((g) => g.checkedIn)
    .sort((a, b) => (b.checkedInAt ?? "").localeCompare(a.checkedInAt ?? ""));
  const purchaseSize = new Map<string, number>();
  for (const g of all) {
    purchaseSize.set(g.purchaseId, (purchaseSize.get(g.purchaseId) ?? 0) + 1);
  }
  const q = query.trim().toLowerCase();
  const source = tab === "list" ? all : checkedIn;
  const shown = q
    ? source.filter(
        (g) => g.name.toLowerCase().includes(q) || g.email.toLowerCase().includes(q)
      )
    : source;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-7 pb-28 sm:px-8 sm:pt-10 sm:pb-12">
      <header className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <EventMark className="hidden sm:inline-flex" />
          <div className="min-w-0">
            <p className="eyebrow text-brass">Guest list & check-in</p>
            <h1 className="mt-1 font-display text-[27px] leading-tight sm:text-4xl">{EVENT.name}</h1>
            <p className="mt-1 text-xs leading-5 text-faint sm:text-sm">
              {EVENT.date} · {EVENT.arrival}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link href="/scan" className="btn-wine hidden px-4 py-2 sm:inline-flex">
            <Icon name="scan" /> Open scanner
          </Link>
          <button onClick={signOut} className="btn-quiet">
            <Icon name="logout" className="hidden sm:block" /> Sign out
          </button>
        </div>
      </header>

      {loadError && (
        <div role="alert" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ember/25 bg-ember/5 p-4 text-sm text-ember">
          <p className="min-w-0 flex-1">{loadError}</p>
          <button type="button" className="btn-quiet" onClick={() => void refresh()}>Retry loading</button>
        </div>
      )}

      <section className="mt-7 grid grid-cols-3 gap-2 sm:mt-8 sm:gap-4">
        {(
          [
            ["On the list", all.length],
            ["Ticket value", formatPrice(all.reduce((s, g) => s + TICKET_TYPES[g.type].price, 0))],
            ["Checked in", checkedIn.length],
          ] as const
        ).map(([label, n]) => (
          <div key={label} className="panel px-3 py-4 sm:px-5 sm:py-5">
            <p className="font-display text-[26px] leading-tight sm:text-4xl">{guests === null ? "…" : n}</p>
            <p className="mt-1 text-[10px] tracking-wide text-faint sm:text-[11px]">{label}</p>
          </div>
        ))}
      </section>

      <section className="panel mt-5 p-5 sm:mt-6 sm:p-7">
        <h2 className="font-display text-2xl">Add a paid guest</h2>
        <p className="mt-0.5 text-sm text-faint">
          Once payment is confirmed, add them here, then send their ticket.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <div className="w-full sm:flex-1">
            <TypeToggle value={ticketType} onChange={setTicketType} />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-soft">Tickets</span>
            <div className="flex items-center rounded-lg border border-line bg-ivory/60 p-1">
              <button
                type="button"
                onClick={() => setQty((n) => Math.max(1, n - 1))}
                className="btn min-h-10 w-10 text-lg"
                aria-label="One ticket less"
                disabled={qty <= 1}
              >
                −
              </button>
              <span className="w-8 text-center font-display text-xl">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((n) => Math.min(10, n + 1))}
                className="btn min-h-10 w-10 text-lg"
                aria-label="One ticket more"
                disabled={qty >= 10}
              >
                +
              </button>
            </div>
          </div>
        </div>
        <form onSubmit={addGuest} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            className="field min-h-11 sm:flex-1"
            placeholder="Full name"
            aria-label="Guest full name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="off"
            required
          />
          <input
            type="email"
            className="field min-h-11 sm:flex-1"
            placeholder="Email address (optional)"
            aria-label="Guest email address (optional)"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="off"
          />
          <button className="btn-wine min-h-11 px-5" disabled={adding}>
            {adding ? "Adding…" : "Add to list"}
          </button>
        </form>
        {addError && <p role="alert" className="mt-2 text-sm text-ember">{addError}</p>}
      </section>

      <section className="mt-7 sm:mt-8">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-line/60 p-1 sm:inline-flex">
            <button
              onClick={() => setTab("list")}
              className={`btn min-h-10 ${tab === "list" ? "bg-card text-ink shadow-sm" : "text-soft hover:text-ink"}`}
            >
              Everyone ({guests === null ? "…" : all.length})
            </button>
            <button
              onClick={() => setTab("in")}
              className={`btn min-h-10 ${tab === "in" ? "bg-card text-ink shadow-sm" : "text-soft hover:text-ink"}`}
            >
              Checked in ({guests === null ? "…" : checkedIn.length})
            </button>
          </div>
          <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:justify-end">
            <input
              type="text"
              className="field min-h-11 sm:max-w-56"
              placeholder="Search name or email"
              aria-label="Search guests"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button
              onClick={sendReminders}
              disabled={reminding || guests === null || Boolean(loadError)}
              className="btn-quiet min-h-11"
              title="Emails every buyer on the list a reminder with the event details and their ticket links"
            >
              <Icon name="mail" />{reminding ? "Sending reminders…" : "Remind everyone"}
            </button>
          </div>
        </div>

        <div className="panel mt-4 overflow-hidden">
          {guests === null ? (
            <p className="p-6 text-sm text-faint">{loadError ? "The guest list could not be loaded. Retry using the button above." : "Loading the list…"}</p>
          ) : shown.length === 0 ? (
            <div className="p-8 text-center">
              <p className="font-display text-xl">
                {tab === "in" ? "No arrivals yet" : q ? "No matches" : "The list is empty"}
              </p>
              <p className="mt-1 text-sm text-faint">
                {tab === "in"
                  ? "Guests appear here the moment their ticket is scanned."
                  : q
                    ? "Try a different name or email."
                    : "Add the first paid guest above to get started."}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-line/70">
              {shown.map((g) => (
                <li key={g.id}>
                  <div className="flex items-center gap-3 px-4 py-4 transition-colors active:bg-ivory/60 sm:px-6 hover:bg-ivory/40">
                    <button
                      onClick={() => setSelected(g)}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                      aria-label={`Options for ${g.name}`}
                    >
                      <span
                        className={`flex size-11 shrink-0 items-center justify-center rounded-full font-display text-lg ${avatarTone(g.id)}`}
                        aria-hidden
                      >
                        {initials(g.name)}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{g.name}</span>
                        <span className="block truncate text-sm text-faint">
                          {g.email || "No email address yet"}
                        </span>
                        <span className="mt-1 flex flex-wrap gap-1.5">
                          <span className="chip bg-leaf/10 text-leaf">{TICKET_TYPES[g.type].label}</span>
                          {(purchaseSize.get(g.purchaseId) ?? 1) > 1 && (
                            <span className="chip bg-ink/10 text-ink">
                              Group of {purchaseSize.get(g.purchaseId)}
                            </span>
                          )}
                          {g.checkedIn ? (
                            <span className="chip bg-leaf/10 text-leaf">
                              ✓ In · {g.checkedInAt?.slice(11, 16)}
                            </span>
                          ) : !g.email ? (
                            <span className="chip bg-brass/15 text-brass">Needs email</span>
                          ) : g.emailError ? (
                            <span className="chip bg-ember/10 text-ember">Email failed</span>
                          ) : g.emailSent ? (
                            <span className="chip bg-brass/15 text-brass">Ticket sent</span>
                          ) : (
                            <span className="chip bg-line/60 text-soft">No ticket yet</span>
                          )}
                        </span>
                      </span>
                    </button>
                    {!g.checkedIn && (
                      <button
                        onClick={() => sendEmail(g)}
                        disabled={sendingId === g.id}
                        className={`${g.emailSent ? "btn-quiet" : "btn-wine"} min-h-10 shrink-0`}
                      >
                        {sendingId === g.id ? "Sending…" : g.emailSent ? "Send again" : "Send email"}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Floating scanner button on mobile */}
      <Link
        href="/scan"
        className="fixed right-4 bottom-4 z-40 flex items-center gap-2 rounded-full bg-wine px-5 py-3.5 text-sm font-bold text-ivory shadow-lg shadow-night/25 active:scale-95 sm:hidden"
        style={{ marginBottom: "env(safe-area-inset-bottom)" }}
      >
        <Icon name="scan" /> Scan tickets
      </Link>

      {/* Guest action sheet */}
      {selected && (
        <Dialog label={`Actions for ${selected.name}`} onClose={closeSelected}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="sheet-in max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-line bg-card pb-[max(env(safe-area-inset-bottom),12px)] sm:rounded-2xl sm:pb-3"
          >
            <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-line sm:hidden" />
            <div className="flex items-center gap-3 px-5 pt-4 pb-3">
              <span
                className={`flex size-12 shrink-0 items-center justify-center rounded-full font-display text-xl ${avatarTone(selected.id)}`}
                aria-hidden
              >
                {initials(selected.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate font-display text-2xl leading-tight">{selected.name}</p>
                <p className="truncate text-sm text-faint">
                  {selected.email || "No email address yet"}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 px-5 pb-3">
              <span className="chip bg-leaf/10 text-leaf">{TICKET_TYPES[selected.type].label}</span>
              {(purchaseSize.get(selected.purchaseId) ?? 1) > 1 && (
                <span className="chip bg-ink/10 text-ink">
                  Bought together: {purchaseSize.get(selected.purchaseId)} tickets
                </span>
              )}
              {selected.checkedIn ? (
                <span className="chip bg-leaf/10 text-leaf">
                  ✓ Checked in at {selected.checkedInAt?.slice(11, 16)}
                </span>
              ) : (
                <span className="chip bg-line/60 text-soft">Not arrived yet</span>
              )}
              {!selected.email ? (
                <span className="chip bg-brass/15 text-brass">Needs an email address</span>
              ) : selected.emailError ? (
                <span className="chip bg-ember/10 text-ember">Last email failed</span>
              ) : selected.emailSent ? (
                <span className="chip bg-brass/15 text-brass">Ticket sent</span>
              ) : (
                <span className="chip bg-line/60 text-soft">Ticket not sent</span>
              )}
            </div>
            {selected.emailError && (
              <p className="mx-5 mb-3 rounded-xs border border-ember/30 bg-ember/5 px-3 py-2 text-sm text-ember">
                {selected.emailError}
              </p>
            )}
            <div className="border-t border-line/70 px-2 py-2">
              {!selected.checkedIn && (
                <button
                  onClick={() => sendEmail(selected)}
                  disabled={sendingId === selected.id}
                  className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xs px-3 text-left font-medium hover:bg-ivory/60 disabled:opacity-50"
                >
                  <Icon name="mail" className="mx-1" />
                  {sendingId === selected.id
                    ? "Sending…"
                    : (purchaseSize.get(selected.purchaseId) ?? 1) > 1
                      ? `Email all ${purchaseSize.get(selected.purchaseId)} tickets${selected.emailSent ? " again" : ""}`
                      : selected.emailSent
                        ? "Send ticket again"
                        : "Send ticket by email"}
                </button>
              )}
              <button
                onClick={async () => {
                  const ok = await copyText(
                    `${window.location.origin}/ticket/${selected.code}`
                  );
                  showToast(ok ? "ok" : "err", ok ? "Ticket link copied" : "Could not copy the link");
                }}
                className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xs px-3 text-left font-medium hover:bg-ivory/60"
              >
                <Icon name="link" className="mx-1" />
                Copy ticket link
              </button>
              <a
                href={`/ticket/${selected.code}`}
                target="_blank"
                className="flex min-h-12 w-full items-center gap-3 rounded-xs px-3 text-left font-medium hover:bg-ivory/60"
              >
                <Icon name="ticket" className="mx-1" />
                View ticket
              </a>
              <button
                onClick={() => openEdit(selected)}
                className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xs px-3 text-left font-medium hover:bg-ivory/60"
              >
                <Icon name="edit" className="mx-1" />
                Edit guest or pass
              </button>
              <button
                onClick={() => removeGuest(selected)}
                className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xs px-3 text-left font-medium text-ember hover:bg-ember/5"
              >
                <Icon name="trash" className="mx-1" />
                Remove from list
              </button>
            </div>
            <div className="px-4 pt-1">
              <button onClick={() => setSelected(null)} className="btn-quiet min-h-11 w-full">
                Close
              </button>
            </div>
          </div>
        </Dialog>
      )}

      {/* Edit dialog */}
      {editing && (
        <Dialog label="Edit guest" onClose={closeEditing}>
          <form
            onSubmit={saveEdit}
            onClick={(e) => e.stopPropagation()}
            className="sheet-in max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-line bg-card p-5 pb-[max(env(safe-area-inset-bottom),20px)] sm:rounded-2xl sm:p-6"
          >
            <h2 className="font-display text-2xl">Edit guest</h2>
            <div className="mt-4">
              <TypeToggle value={editType} onChange={setEditType} />
            </div>
            <label className="mt-3 block text-sm font-medium text-soft">
              Name
              <input
                type="text"
                className="field mt-1.5 min-h-11"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
              />
            </label>
            <label className="mt-3 block text-sm font-medium text-soft">
              Email (optional)
              <input
                type="email"
                className="field mt-1.5 min-h-11"
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
              />
            </label>
            <p className="mt-2 text-xs text-faint">
              Changing the email or pass resets its status to “not sent”, so you can
              send the updated ticket.
            </p>
            {editError && <p role="alert" className="mt-2 text-sm text-ember">{editError}</p>}
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="btn-quiet min-h-11 flex-1"
              >
                Cancel
              </button>
              <button className="btn-wine min-h-11 flex-1" disabled={savingEdit}>
                {savingEdit ? "Saving…" : "Save changes"}
              </button>
            </div>
          </form>
        </Dialog>
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className={`toast-in fixed bottom-20 left-1/2 z-[60] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-md px-4 py-3 text-center text-sm font-medium text-ivory shadow-lg sm:bottom-6 ${
            toast.kind === "ok" ? "bg-ink" : "bg-ember"
          }`}
        >
          {toast.text}
        </div>
      )}
    </main>
  );
}
