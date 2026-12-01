"use client";

import { useState } from "react";
import { Icon } from "@/app/components/ui-icon";
import { EVENT } from "@/lib/event";

export default function ShareButtons({ code }: { code: string }) {
  const [note, setNote] = useState("");

  async function copyLink() {
    const link = `${window.location.origin}/ticket/${code}`;
    try {
      await navigator.clipboard.writeText(link);
      setNote("Ticket link copied");
    } catch {
      setNote(link);
    }
  }

  async function shareImage() {
    try {
      const res = await fetch(`/api/ticket/${code}/image`);
      if (!res.ok) throw new Error("Ticket image unavailable");
      const blob = await res.blob();
      const file = new File([blob], `${EVENT.id}-ticket.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `${EVENT.name} ticket` });
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${EVENT.id}-ticket.png`;
      a.click();
      URL.revokeObjectURL(url);
      setNote("Ticket image saved to your downloads");
    } catch {
      setNote("Could not share the image. Try a screenshot instead.");
    }
  }

  return (
    <div className="mt-6">
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={copyLink}
          className="btn min-h-12 bg-ivory px-3 text-wine-deep hover:bg-white"
        >
          <Icon name="link" /> Copy link
        </button>
        <button
          onClick={shareImage}
          className="btn min-h-12 border border-ivory/25 px-3 text-ivory hover:border-gold"
        >
          <Icon name="ticket" /> Save / share
        </button>
      </div>
      {note && <p role="status" className="mt-3 text-sm break-all text-ivory/70">{note}</p>}
    </div>
  );
}
