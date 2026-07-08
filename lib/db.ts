import Database from "better-sqlite3";
import crypto from "crypto";
import fs from "fs";
import path from "path";

export type Guest = {
  id: number;
  name: string;
  email: string;
  code: string;
  emailSent: number;
  emailError: string | null;
  checkedIn: number;
  checkedInAt: string | null;
  createdAt: string;
};

declare global {
  // eslint-disable-next-line no-var
  var __dinnerDb: Database.Database | undefined;
}

function open(): Database.Database {
  const dir = path.join(process.cwd(), "data");
  fs.mkdirSync(dir, { recursive: true });
  const db = new Database(path.join(dir, "dinner.db"));
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS guests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      code TEXT NOT NULL UNIQUE,
      emailSent INTEGER NOT NULL DEFAULT 0,
      emailError TEXT,
      checkedIn INTEGER NOT NULL DEFAULT 0,
      checkedInAt TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  return db;
}

export function db(): Database.Database {
  if (!global.__dinnerDb) global.__dinnerDb = open();
  return global.__dinnerDb;
}

// Unambiguous alphabet: no 0/O, 1/I/L.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

function newCode(): string {
  const bytes = crypto.randomBytes(10);
  let out = "";
  for (let i = 0; i < 10; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

export function listGuests(): Guest[] {
  return db()
    .prepare("SELECT * FROM guests ORDER BY createdAt DESC, id DESC")
    .all() as Guest[];
}

export function getGuest(id: number): Guest | undefined {
  return db().prepare("SELECT * FROM guests WHERE id = ?").get(id) as
    | Guest
    | undefined;
}

export function getGuestByCode(code: string): Guest | undefined {
  return db().prepare("SELECT * FROM guests WHERE code = ?").get(code) as
    | Guest
    | undefined;
}

export function addGuest(name: string, email: string): Guest {
  for (;;) {
    const code = newCode();
    try {
      const info = db()
        .prepare("INSERT INTO guests (name, email, code) VALUES (?, ?, ?)")
        .run(name, email, code);
      return getGuest(Number(info.lastInsertRowid))!;
    } catch (e) {
      // Retry only on the (vanishingly rare) code collision.
      if (!(e instanceof Error) || !e.message.includes("UNIQUE")) throw e;
    }
  }
}

export function updateGuest(
  id: number,
  fields: { name?: string; email?: string }
): Guest | undefined {
  const guest = getGuest(id);
  if (!guest) return undefined;
  const name = fields.name ?? guest.name;
  const email = fields.email ?? guest.email;
  // A changed address hasn't received anything yet — reset the sent flag.
  const emailChanged = email !== guest.email;
  db()
    .prepare(
      "UPDATE guests SET name = ?, email = ?, emailSent = ?, emailError = ? WHERE id = ?"
    )
    .run(
      name,
      email,
      emailChanged ? 0 : guest.emailSent,
      emailChanged ? null : guest.emailError,
      id
    );
  return getGuest(id);
}

export function deleteGuest(id: number): boolean {
  return db().prepare("DELETE FROM guests WHERE id = ?").run(id).changes > 0;
}

export function recordEmailResult(id: number, ok: boolean, error?: string) {
  if (ok) {
    db()
      .prepare("UPDATE guests SET emailSent = 1, emailError = NULL WHERE id = ?")
      .run(id);
  } else {
    db()
      .prepare("UPDATE guests SET emailError = ? WHERE id = ?")
      .run(error ?? "Could not send", id);
  }
}

export type CheckInResult =
  | { status: "not_found" }
  | { status: "already"; guest: Guest }
  | { status: "ok"; guest: Guest };

export function checkIn(code: string): CheckInResult {
  const run = db().transaction((c: string): CheckInResult => {
    const guest = getGuestByCode(c);
    if (!guest) return { status: "not_found" };
    if (guest.checkedIn) return { status: "already", guest };
    db()
      .prepare(
        "UPDATE guests SET checkedIn = 1, checkedInAt = datetime('now', 'localtime') WHERE id = ?"
      )
      .run(guest.id);
    return { status: "ok", guest: getGuest(guest.id)! };
  });
  return run(code);
}
