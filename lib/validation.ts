import { DEFAULT_TICKET_TYPE, isTicketType, type TicketType } from "./event";
import { RequestError } from "./api-server";
import { EMAIL_RE } from "./mail";

export function guestName(value: unknown): string {
  if (typeof value !== "string" || !value.trim())
    throw new RequestError("Name is required.");
  const name = value.trim();
  if (name.length > 150)
    throw new RequestError("Keep the guest’s name to 150 characters or fewer.");
  return name;
}

export function guestEmail(value: unknown): string {
  if (value === undefined) return "";
  if (typeof value !== "string")
    throw new RequestError("Enter a valid email address or leave it blank.");
  const email = value.trim().toLowerCase();
  if (email.length > 254 || (email && !EMAIL_RE.test(email)))
    throw new RequestError("Enter a valid email address or leave it blank.");
  return email;
}

export function passType(value: unknown = DEFAULT_TICKET_TYPE): TicketType {
  if (!isTicketType(value)) throw new RequestError("Choose a valid pass.");
  return value;
}

export function ticketQuantity(value: unknown = 1): number {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > 10
  ) {
    throw new RequestError("Choose between 1 and 10 tickets.");
  }
  return value;
}
