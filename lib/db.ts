import { Collection, MongoClient, ObjectId, WithId } from "mongodb";
import crypto from "crypto";
import { DEFAULT_TICKET_TYPE, EVENT, type TicketType } from "./event";

export type { TicketType } from "./event";

// Give the new event its own list. Existing Starlight records stay in `guests`.
const GUEST_COLLECTION = `guests_${EVENT.id.replaceAll("-", "_")}`;

export type Guest = {
  id: string;
  name: string;
  email: string;
  code: string;
  type: TicketType;
  purchaseId: string;
  emailSent: boolean;
  emailError: string | null;
  checkedIn: boolean;
  checkedInAt: string | null;
  createdAt: string;
};

// Missing optional fields fall back to the standard pass and a single purchase.
type GuestDoc = Omit<Guest, "id" | "type" | "purchaseId"> & {
  type?: TicketType;
  purchaseId?: string;
};

declare global {
  var __dinnerMongo: Promise<MongoClient> | undefined;
}

function clientPromise(): Promise<MongoClient> {
  if (!global.__dinnerMongo) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("MONGODB_URI is not set");
    const client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 8000,
      connectTimeoutMS: 8000,
      maxPoolSize: 10,
    });
    const connection = client.connect().then(async () => {
      const col = client.db().collection(GUEST_COLLECTION);
      // emails are no longer unique: one buyer can purchase several
      // tickets and can come back later to buy more with the same email
      await col.createIndexes([
        { key: { code: 1 }, unique: true },
        { key: { email: 1 } },
        { key: { purchaseId: 1 } },
      ]);
      return client;
    }).catch(async (error) => {
      // A transient failure must not poison every later request in this process.
      if (global.__dinnerMongo === connection) global.__dinnerMongo = undefined;
      await client.close().catch(() => {});
      throw error;
    });
    global.__dinnerMongo = connection;
  }
  return global.__dinnerMongo;
}

async function guests(): Promise<Collection<GuestDoc>> {
  const client = await clientPromise();
  // db name comes from the URI path (e.g. .../churchDinnerDB)
  return client.db().collection<GuestDoc>(GUEST_COLLECTION);
}

function now(): string {
  // "YYYY-MM-DD HH:MM:SS" in the event's timezone
  return new Date().toLocaleString("sv-SE", { timeZone: "Africa/Lagos" });
}

function toGuest(doc: WithId<GuestDoc>): Guest {
  const { _id, ...rest } = doc;
  const id = _id.toHexString();
  return {
    id,
    ...rest,
    type: rest.type ?? DEFAULT_TICKET_TYPE,
    purchaseId: rest.purchaseId ?? id,
  };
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

export async function getGuestsByPurchase(purchaseId: string): Promise<Guest[]> {
  const col = await guests();
  const byField = await col.find({ purchaseId }).sort({ _id: 1 }).toArray();
  if (byField.length > 0) return byField.map(toGuest);
  // older single tickets have no purchaseId field; their own id is the purchase
  if (ObjectId.isValid(purchaseId)) {
    const doc = await col.findOne({
      _id: new ObjectId(purchaseId),
      purchaseId: { $exists: false },
    });
    if (doc) return [toGuest(doc)];
  }
  return [];
}

export async function countTicketsByEmail(email: string): Promise<number> {
  if (!email) return 0;
  const col = await guests();
  return col.countDocuments({ email });
}

/**
 * Creates `qty` tickets in one purchase. If the buyer already has tickets
 * under this email, the new ones join that existing purchase so a single
 * email can carry all of their tickets.
 */
export async function addGuests(
  name: string,
  email: string,
  type: TicketType,
  qty: number
): Promise<Guest[]> {
  const col = await guests();

  let purchaseId: string = crypto.randomUUID();
  let existingCount = 0;
  if (email) {
    const existing = await col.find({ email }).sort({ _id: 1 }).toArray();
    if (existing.length > 0) {
      existingCount = existing.length;
      const first = toGuest(existing[0]);
      purchaseId = first.purchaseId;
      // older docs may miss the field; stamp the group so it stays together
      await col.updateMany({ email }, { $set: { purchaseId } });
    }
  }

  const docs: GuestDoc[] = [];
  for (let i = 0; i < qty; i++) {
    const n = existingCount + i + 1;
    docs.push({
      name: existingCount + i === 0 ? name : `${name} (guest ${n})`,
      email,
      type,
      purchaseId,
      code: newCode(),
      emailSent: false,
      emailError: null,
      checkedIn: false,
      checkedInAt: null,
      createdAt: now(),
    });
  }
  const { insertedIds } = await col.insertMany(docs);
  return docs.map((doc, i) => toGuest({ ...doc, _id: insertedIds[i] }));
}

export async function updateGuest(
  id: string,
  fields: { name?: string; email?: string; type?: TicketType }
): Promise<Guest | null> {
  const guest = await getGuest(id);
  if (!guest) return null;
  const set: Partial<GuestDoc> = {};
  if (fields.name !== undefined) set.name = fields.name;
  if (fields.type !== undefined && fields.type !== guest.type) {
    set.type = fields.type;
    set.emailSent = false;
    set.emailError = null;
  }
  if (fields.email !== undefined && fields.email !== guest.email) {
    // A changed address hasn't received anything yet, so reset the sent
    // flag; a new address also means a new buyer, so leave the old purchase.
    set.email = fields.email;
    set.emailSent = false;
    set.emailError = null;
    set.purchaseId = crypto.randomUUID();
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
