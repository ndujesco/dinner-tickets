// Event details. Not secrets, so they live in code, not .env.
// Safe to import from both server and client components.
export const EVENT = {
  id: "december-unscripted-2026",
  name: "December Unscripted",
  theme: "Celebrate the greatest gift of all, Jesus Christ.",
  description:
    "A time to connect, laugh, create memories, share love and celebrate the greatest gift of all, Jesus Christ.",
  date: "Sunday, 27th December 2026",
  arrival: "5:30pm prompt",
  venue: "Church premises",
  church: "St Anthony Catholic Church",
  address: "AIT Road, Alagbado, Lagos",
  social: "st.anthonyalagbado",
  activities: [
    "Sip & paint",
    "Stage play",
    "Food",
    "Karaoke",
    "Dance & good music",
    "Bible trivia & Christmas quiz",
  ],
} as const;

export const TICKET_TYPES = {
  picasso: { label: "Picasso Pass", price: 5000 },
  unscripted: { label: "Unscripted Pass", price: 3000 },
  kiddies: { label: "Kiddies Pass", price: 1000 },
} as const;

export type TicketType = keyof typeof TICKET_TYPES;
export const DEFAULT_TICKET_TYPE: TicketType = "unscripted";

export function isTicketType(value: unknown): value is TicketType {
  return typeof value === "string" && Object.hasOwn(TICKET_TYPES, value);
}

export function formatPrice(amount: number): string {
  return `₦${amount.toLocaleString("en-NG")}`;
}

// Every activity in the app (tickets added, emails sent, edits, removals,
// check-ins) is reported to both Chizzy and the church media team.
export const ACTIVITY_EMAILS = [
  "oforjamachinazo@gmail.com",
  "saccmediateam@gmail.com",
];
