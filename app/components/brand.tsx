import { EVENT } from "@/lib/event";

export function EventMark({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`event-mark ${className}`}>DU<span>✦</span></span>;
}

export function EventWordmark({ className = "" }: { className?: string }) {
  const [month, ...title] = EVENT.name.split(" ");
  return (
    <h1 className={`event-wordmark ${className}`}>
      <span>{month}</span>
      <span>{title.join(" ")}</span>
    </h1>
  );
}
