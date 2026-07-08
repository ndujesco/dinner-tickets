"use client";

import { useState } from "react";

const EVENT = process.env.NEXT_PUBLIC_EVENT_NAME || "Church Dinner";

export default function ShareButtons({
  code,
  name,
}: {
  code: string;
  name: string;
}) {
  const [note, setNote] = useState("");

  function whatsApp() {
    const link = `${window.location.origin}/ticket/${code}`;
    const text = `🎟 ${name}'s ticket for ${EVENT}. It admits one person and will be scanned at the entrance:\n${link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  }

  async function shareImage() {
    try {
      const res = await fetch(`/api/ticket/${code}/image`);
      const blob = await res.blob();
      const file = new File([blob], "dinner-ticket.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `${EVENT} ticket` });
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "dinner-ticket.png";
      a.click();
      URL.revokeObjectURL(url);
      setNote("Ticket image saved to your downloads.");
    } catch {
      setNote("Could not share the image. Try a screenshot instead.");
    }
  }

  return (
    <div className="mt-5">
      <div className="flex justify-center gap-2">
        <button
          onClick={whatsApp}
          className="btn bg-[#25D366] px-4 py-2 text-night hover:opacity-90"
        >
          Share on WhatsApp
        </button>
        <button
          onClick={shareImage}
          className="btn border border-ivory/30 px-4 py-2 text-ivory hover:border-brass"
        >
          Save / share image
        </button>
      </div>
      {note && <p className="mt-3 text-sm text-ivory/70">{note}</p>}
    </div>
  );
}
