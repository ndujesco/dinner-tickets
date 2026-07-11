import { Collection, MongoClient, ObjectId, WithId } from "mongodb";
import crypto from "crypto";

export type TicketType = "individual" | "table";

export type Guest = {
  id: string;
  name: string;
  email: string;
  code: string;
  type: TicketType;
  emailSent: boolean;
  emailError: string | null;
  checkedIn: boolean;
  checkedInAt: string | null;
  createdAt: string;
};

// `type` is optional in storage: guests saved before ticket types existed
// don't have it and count as individual tickets
type GuestDoc = Omit<Guest, "id" | "type"> & { type?: TicketType };

declare global {
  // eslint-disable-next-line no-var
  var __dinnerMongo: Promise<MongoClient> | undefined;
}

function clientPromise(): Promise<MongoClient> {
  if (!global.__dinnerMongo) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("MONGODB_URI is not set in .env.local");
    global.__dinnerMongo = new MongoClient(uri).connect().then(async (client) => {
      const col = client.db().collection("guests");
      // replace the old full unique email index with a partial one,
      // so any number of guests can be saved without an email
      await col.dropIndex("email_1").catch(() => {});
      await col.createIndexes([
        { key: { code: 1 }, unique: true },
        {
          key: { email: 1 },
          unique: true,
          name: "email_unique_when_set",
          partialFilterExpression: { email: { $exists: true, $gt: "" } },
        },
      ]);
      return client;
    });
  }
  return global.__dinnerMongo;
}

async function guests(): Promise<Collection<GuestDoc>> {
  const client = await clientPromise();
  // db name comes from the URI path (e.g. .../churchDinnerDB)
  return client.db().collection<GuestDoc>("guests");
}

function now(): string {
  // "YYYY-MM-DD HH:MM:SS" in the event's timezone
  return new Date().toLocaleString("sv-SE", { timeZone: "Africa/Lagos" });
}

function toGuest(doc: WithId<GuestDoc>): Guest {
  const { _id, ...rest } = doc;
  return { id: _id.toHexString(), ...rest, type: rest.type ?? "individual" };
}

// Unambiguous alphabet: no 0/O, 1/I/L.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

function newCode(): string {
  const bytes = crypto.randomBytes(10);
  let out = "";
  for (let i = 0; i < 10; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

export async function listGuests(): Promise<Guest[]> {
  const col = await guests();
  const docs = await col.find().sort({ createdAt: -1, _id: -1 }).toArray();
  return docs.map(toGuest);
}

export async function getGuest(id: string): Promise<Guest | null> {
  if (!ObjectId.isValid(id)) return null;
  const col = await guests();
  const doc = await col.findOne({ _id: new ObjectId(id) });
  return doc && toGuest(doc);
}

export async function getGuestByCode(code: string): Promise<Guest | null> {
  const col = await guests();
  const doc = await col.findOne({ code });
  return doc && toGuest(doc);
}

export async function getGuestByEmail(email: string): Promise<Guest | null> {
  const col = await guests();
  const doc = await col.findOne({ email });
  return doc && toGuest(doc);
}

export async function addGuest(
  name: string,
  email: string,
  type: TicketType
): Promise<Guest> {
  const col = await guests();
  const doc: GuestDoc = {
    name,
    email,
    type,
    code: newCode(),
    emailSent: false,
    emailError: null,
    checkedIn: false,
    checkedInAt: null,
    createdAt: now(),
  };
  const { insertedId } = await col.insertOne(doc);
  return toGuest({ ...doc, _id: insertedId });
}

export async function updateGuest(
  id: string,
  fields: { name?: string; email?: string; type?: TicketType }
): Promise<Guest | null> {
  const guest = await getGuest(id);
  if (!guest) return null;
  const set: Partial<GuestDoc> = {};
  if (fields.name !== undefined) set.name = fields.name;
  if (fields.type !== undefined) set.type = fields.type;
  if (fields.email !== undefined && fields.email !== guest.email) {
    // A changed address hasn't received anything yet, so reset the sent flag.
    set.email = fields.email;
    set.emailSent = false;
    set.emailError = null;
  }
  const col = await guests();
  const doc = await col.findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: set },
    { returnDocument: "after" }
  );
  return doc && toGuest(doc);
}

export async function deleteGuest(id: string): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false;
  const col = await guests();
  const res = await col.deleteOne({ _id: new ObjectId(id) });
  return res.deletedCount > 0;
}

export async function recordEmailResult(
  id: string,
  ok: boolean,
  error?: string
): Promise<void> {
  const col = await guests();
  await col.updateOne(
    { _id: new ObjectId(id) },
    {
      $set: ok
        ? { emailSent: true, emailError: null }
        : { emailError: error ?? "Could not send" },
    }
  );
}

export type CheckInResult =
  | { status: "not_found" }
  | { status: "already"; guest: Guest }
  | { status: "ok"; guest: Guest };

export async function checkIn(code: string): Promise<CheckInResult> {
  const col = await guests();
  // Atomic: only one scan can flip checkedIn from false to true.
  const doc = await col.findOneAndUpdate(
    { code, checkedIn: false },
    { $set: { checkedIn: true, checkedInAt: now() } },
    { returnDocument: "after" }
  );
  if (doc) return { status: "ok", guest: toGuest(doc) };
  const existing = await col.findOne({ code });
  if (!existing) return { status: "not_found" };
  return { status: "already", guest: toGuest(existing) };
}
