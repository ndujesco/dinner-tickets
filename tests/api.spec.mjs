import { test, expect } from "@playwright/test";
import sharp from "sharp";
import jsQR from "jsqr";
import { add, control, database, inbox, login } from "./helpers.mjs";

const currentCollection = "guests_december_unscripted_2026";
test.beforeEach(async ({ request }) => {
  await control(request, "/reset");
  await login(request);
});

test("database startup failure returns JSON and a later request reconnects", async ({
  request,
}) => {
  await control(request, "/database/stop");
  try {
    const failure = await request.get("/api/guests");
    expect(failure.status()).toBe(503);
    expect(failure.headers()["content-type"]).toContain("application/json");
    expect((await failure.json()).code).toBe("DATABASE_UNAVAILABLE");
  } finally {
    await control(request, "/database/start");
  }
  await expect
    .poll(async () => (await request.get("/api/guests")).status(), {
      timeout: 15000,
    })
    .toBe(200);
});

test("authentication protects every admin route, while public artwork is available", async ({
  playwright,
}) => {
  const anon = await playwright.request.newContext({
    baseURL: process.env.TEST_APP_URL,
  });
  try {
    const wrong = await anon.post("/api/login", {
      data: { password: "incorrect" },
    });
    expect(wrong.status()).toBe(401);
    for (const [method, path] of [
      ["get", "/api/guests"],
      ["post", "/api/guests"],
      ["patch", "/api/guests/000000000000000000000000"],
      ["delete", "/api/guests/000000000000000000000000"],
      ["post", "/api/checkin"],
      ["post", "/api/remind"],
      ["post", "/api/guests/000000000000000000000000/send-email"],
    ]) {
      const response = await anon[method](path, { data: {} });
      expect(response.status(), path).toBe(401);
      expect((await response.json()).error).toBeTruthy();
    }
    for (const route of [
      "/opengraph-image",
      "/twitter-image",
      "/icon",
      "/apple-icon",
      "/robots.txt",
    ])
      expect((await anon.get(route)).status(), route).toBe(200);
    expect((await anon.get("/", { maxRedirects: 0 })).status()).toBe(307);
  } finally {
    await anon.dispose();
  }
});

test("malformed JSON and primitive bodies are rejected consistently", async ({
  request,
}) => {
  for (const path of ["/api/guests", "/api/checkin", "/api/login"]) {
    for (const body of ["{broken", "null", "[]", '"text"', "1"]) {
      const response = await request.post(path, {
        data: body,
        headers: { "Content-Type": "application/json" },
      });
      expect(response.status(), `${path}: ${body}`).toBe(400);
      expect(response.headers()["content-type"]).toContain("application/json");
    }
  }
});

test("guest validation rejects invalid names, addresses, pass types and quantities", async ({
  request,
}) => {
  for (const data of [
    {},
    { name: " " },
    { name: 123 },
    { name: "x".repeat(151) },
    { email: "bad" },
    { email: [] },
    { email: null },
    { type: "table" },
    { type: "individual" },
    { type: "toString" },
    { type: null },
    { qty: 0 },
    { qty: 11 },
    { qty: -1 },
    { qty: 1.5 },
    { qty: "2" },
    { qty: null },
    { qty: true },
  ]) {
    const response = await request.post("/api/guests", {
      data: {
        name: "Valid Name",
        email: "buyer@example.test",
        type: "unscripted",
        qty: 1,
        ...data,
      },
    });
    // An empty object supplies the valid defaults above; explicitly test missing name separately.
    if (Object.keys(data).length === 0) continue;
    expect(response.status(), JSON.stringify(data)).toBe(400);
    expect((await response.json()).error).toBeTruthy();
  }
  expect((await request.post("/api/guests", { data: {} })).status()).toBe(400);
});

test("all pass types create separate unique tickets and repeat purchases join one buyer", async ({
  request,
}) => {
  const created = [];
  for (const type of ["picasso", "unscripted", "kiddies"])
    created.push(
      ...(await add(request, {
        name: "  Chizzy & Friends  ",
        email: " BUYER@EXAMPLE.TEST ",
        type,
        qty: 3,
      })),
    );
  expect(created).toHaveLength(9);
  expect(new Set(created.map((g) => g.code)).size).toBe(9);
  expect(new Set(created.map((g) => g.purchaseId)).size).toBe(1);
  for (const guest of created) {
    expect(guest.email).toBe("buyer@example.test");
    expect(guest.code).toMatch(/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{10}$/);
    expect(guest.checkedIn).toBe(false);
    expect(guest.emailSent).toBe(false);
  }
  expect(created[0].name).toBe("Chizzy & Friends");
  expect(created[8].name).toBe("Chizzy & Friends (guest 9)");
  const response = await request.get("/api/guests");
  expect((await response.json()).guests).toHaveLength(9);
});

test("guests without email have independent purchase groups", async ({
  request,
}) => {
  const first = await add(request, { email: "", qty: 2 });
  const second = await add(request, { email: "" });
  expect(first[0].purchaseId).not.toBe(second[0].purchaseId);
  expect(first[0].purchaseId).toBe(first[1].purchaseId);
});

test("concurrent purchases retain every ticket and keep unique admission codes", async ({
  request,
}) => {
  const groups = await Promise.all(
    Array.from({ length: 5 }, () =>
      add(request, { email: "concurrent@example.test", qty: 2 }),
    ),
  );
  const all = groups.flat();
  expect(all).toHaveLength(10);
  expect(new Set(all.map((g) => g.code)).size).toBe(10);
  expect(all.every((g) => g.purchaseId)).toBe(true);
});

test("the old event collection is preserved and old codes cannot enter this event", async ({
  request,
}) => {
  await database(async (db) => {
    await db.collection("guests").deleteMany({});
    await db
      .collection("guests")
      .insertOne({
        name: "Old Event",
        email: "buyer@example.test",
        code: "OLDONLY",
        type: "table",
        checkedIn: false,
      });
  });
  expect((await request.get("/api/guests")).status()).toBe(200);
  expect((await (await request.get("/api/guests")).json()).guests).toHaveLength(
    0,
  );
  expect(
    (
      await (
        await request.post("/api/checkin", { data: { code: "OLDONLY" } })
      ).json()
    ).status,
  ).toBe("not_found");
  await add(request);
  expect(
    await database((db) =>
      db.collection("guests").countDocuments({ code: "OLDONLY" }),
    ),
  ).toBe(1);
});

test("real MongoDB indexes allow shared emails and reject duplicate ticket codes", async ({
  request,
}) => {
  const [guest] = await add(request);
  await add(request);
  const indexes = await database((db) =>
    db.collection(currentCollection).indexes(),
  );
  expect(indexes.find((i) => i.key.code === 1).unique).toBe(true);
  expect(indexes.find((i) => i.key.email === 1).unique).not.toBe(true);
  await expect(
    database((db) =>
      db.collection(currentCollection).insertOne({ ...guest, _id: undefined }),
    ),
  ).rejects.toMatchObject({ code: 11000 });
});

test("editing names, pass types and emails preserves admission and resets the correct flags", async ({
  request,
}) => {
  const [guest, sibling] = await add(request, { qty: 2 });
  await request.post(`/api/guests/${guest.id}/send-email`);
  let response = await request.patch(`/api/guests/${guest.id}`, {
    data: { name: "Amaka <script> & Friends" },
  });
  expect(response.status()).toBe(200);
  let updated = (await response.json()).guest;
  expect(updated.emailSent).toBe(true);
  expect(updated.code).toBe(guest.code);
  response = await request.patch(`/api/guests/${guest.id}`, {
    data: { type: "picasso" },
  });
  updated = (await response.json()).guest;
  expect(updated.type).toBe("picasso");
  expect(updated.emailSent).toBe(false);
  response = await request.patch(`/api/guests/${guest.id}`, {
    data: { email: " OTHER@EXAMPLE.TEST " },
  });
  updated = (await response.json()).guest;
  expect(updated.email).toBe("other@example.test");
  expect(updated.purchaseId).not.toBe(sibling.purchaseId);
  for (const data of [
    { name: "" },
    { name: 12 },
    { email: "invalid" },
    { type: "table" },
    {},
  ])
    expect(
      (await request.patch(`/api/guests/${guest.id}`, { data })).status(),
      JSON.stringify(data),
    ).toBe(400);
});

test("invalid and missing record IDs return JSON 404 across edit, remove and mail routes", async ({
  request,
}) => {
  for (const id of ["invalid", "000000000000000000000000"]) {
    expect(
      (
        await request.patch(`/api/guests/${id}`, { data: { name: "A" } })
      ).status(),
    ).toBe(404);
    expect((await request.delete(`/api/guests/${id}`)).status()).toBe(404);
    expect((await request.post(`/api/guests/${id}/send-email`)).status()).toBe(
      404,
    );
  }
});

for (const type of ["picasso", "unscripted", "kiddies"])
  test(`${type}: PNG QR decodes to its actual ticket URL, including long Unicode names`, async ({
    request,
  }) => {
    const [guest] = await add(request, {
      name: "Chinazo Ọfọrjama & A Very Long Family Name",
      type,
    });
    const response = await request.get(
      `/api/ticket/${guest.code.toLowerCase()}/image`,
    );
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/png");
    const png = await response.body();
    const { data, info } = await sharp(png)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect(info.width).toBe(720);
    expect(info.height).toBe(1040);
    const qr = jsQR(new Uint8ClampedArray(data), info.width, info.height);
    expect(qr?.data).toBe(`${process.env.TEST_APP_URL}/ticket/${guest.code}`);
    const page = await request.get(`/ticket/${guest.code}`, {
      headers: { "User-Agent": "WhatsApp/2.24.6.77 A" },
    });
    expect(page.status()).toBe(200);
    const html = await page.text();
    expect(html).toContain("noindex");
    expect(html).toContain("/opengraph-image");
    expect(html).not.toMatch(/property="og:image"[^>]+\/api\/ticket/);
  });

test("twenty simultaneous scans admit exactly one guest", async ({
  request,
}) => {
  const [guest] = await add(request);
  const responses = await Promise.all(
    Array.from({ length: 20 }, () =>
      request.post("/api/checkin", { data: { code: guest.code } }),
    ),
  );
  const results = await Promise.all(responses.map((r) => r.json()));
  expect(results.filter((r) => r.status === "ok")).toHaveLength(1);
  expect(results.filter((r) => r.status === "already")).toHaveLength(19);
  expect(results[0].guest.checkedInAt).toMatch(
    /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/,
  );
});

test("scanner accepts forwarded URLs, lowercase codes, and distinguishes unknown codes", async ({
  request,
}) => {
  const [guest] = await add(request);
  const ok = await request.post("/api/checkin", {
    data: {
      code: `${process.env.TEST_APP_URL}/ticket/${guest.code.toLowerCase()}?from=share`,
    },
  });
  expect((await ok.json()).status).toBe("ok");
  expect(
    (
      await (
        await request.post("/api/checkin", { data: { code: "UNKNOWNCODE" } })
      ).json()
    ).status,
  ).toBe("not_found");
  for (const code of ["", null, 123, {}, "x".repeat(2049)])
    expect(
      (await request.post("/api/checkin", { data: { code } })).status(),
    ).toBe(400);
});

test("one email contains the complete mixed-pass purchase and escaped attendee text", async ({
  request,
}) => {
  const guests = [
    ...(await add(request, { name: "Guest <b> & Friends", type: "picasso" })),
    ...(await add(request, { type: "unscripted" })),
    ...(await add(request, { type: "kiddies" })),
  ];
  expect(
    (await request.post(`/api/guests/${guests[0].id}/send-email`)).status(),
  ).toBe(200);
  await expect
    .poll(async () => (await inbox(request, "buyer@example.test")).length)
    .toBe(1);
  const [mail] = await inbox(request, "buyer@example.test");
  expect(mail.attachments).toHaveLength(3);
  expect(mail.html).toContain("Guest &lt;b&gt; &amp; Friends");
  expect(mail.html).not.toContain("Guest <b>");
  for (const label of ["Picasso Pass", "Unscripted Pass", "Kiddies Pass"])
    expect(mail.html).toContain(label);
  for (const guest of guests)
    expect(mail.html).toContain(`/ticket/${guest.code}`);
  const records = (await (await request.get("/api/guests")).json()).guests;
  expect(records.every((g) => g.emailSent)).toBe(true);
});

test("mail failure marks all included passes failed and allows a successful resend", async ({
  request,
}) => {
  const guests = await add(request, { qty: 3 });
  await control(request, "/smtp", { rejectRecipients: ["buyer@example.test"] });
  const response = await request.post(`/api/guests/${guests[0].id}/send-email`);
  expect(response.status()).toBe(502);
  expect((await response.json()).error).toBeTruthy();
  let records = (await (await request.get("/api/guests")).json()).guests;
  expect(records.every((g) => g.emailError && !g.emailSent)).toBe(true);
  await control(request, "/smtp");
  expect(
    (await request.post(`/api/guests/${guests[1].id}/send-email`)).status(),
  ).toBe(200);
  records = (await (await request.get("/api/guests")).json()).guests;
  expect(records.every((g) => g.emailSent && g.emailError === null)).toBe(true);
});

test("mail requires a recipient, and SMTP authentication failures are reported", async ({
  request,
}) => {
  const [blank] = await add(request, { email: "" });
  expect(
    (await request.post(`/api/guests/${blank.id}/send-email`)).status(),
  ).toBe(400);
  const [guest] = await add(request);
  await control(request, "/smtp", { rejectAuth: true });
  const response = await request.post(`/api/guests/${guest.id}/send-email`);
  expect(response.status()).toBe(502);
  expect((await response.json()).error).toBeTruthy();
});

test("reminders are grouped by buyer, skip empty emails, and include all pass links", async ({
  request,
}) => {
  const first = await add(request, { qty: 3 });
  await add(request, { email: "second@example.test", qty: 2 });
  await add(request, { email: "", qty: 2 });
  const response = await request.post("/api/remind");
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ sent: 2, failed: [], skipped: 2 });
  const [mail] = await inbox(request, "buyer@example.test");
  expect(mail.attachments).toHaveLength(0);
  for (const guest of first)
    expect(mail.html).toContain(`/ticket/${guest.code}`);
  expect(await inbox(request, "second@example.test")).toHaveLength(1);
});

test("reminders report individual failures and empty lists clearly", async ({
  request,
}) => {
  expect((await request.post("/api/remind")).status()).toBe(400);
  await add(request);
  await add(request, { email: "reject@example.test" });
  await control(request, "/smtp", {
    rejectRecipients: ["reject@example.test"],
  });
  const result = await (await request.post("/api/remind")).json();
  expect(result.sent).toBe(1);
  expect(result.failed).toEqual(["reject@example.test"]);
});

test("activity reports reach both approved organiser addresses via local SMTP", async ({
  request,
}) => {
  await add(request, { name: "Activity Test" });
  await expect
    .poll(async () =>
      (await inbox(request, "saccmediateam@gmail.com")).some((mail) =>
        mail.subject.includes("Activity Test"),
      ),
    )
    .toBe(true);
  const report = (await inbox(request, "saccmediateam@gmail.com")).find(
    (mail) => mail.subject.includes("Activity Test"),
  );
  expect(report.to.sort()).toEqual([
    "oforjamachinazo@gmail.com",
    "saccmediateam@gmail.com",
  ]);
  expect(report.html).toContain("RUNNING TOTALS");
});

test("deletion invalidates the ticket page, image, and admission code", async ({
  request,
}) => {
  const [guest] = await add(request);
  expect((await request.delete(`/api/guests/${guest.id}`)).status()).toBe(200);
  expect((await request.get(`/api/ticket/${guest.code}/image`)).status()).toBe(
    404,
  );
  expect(
    (
      await request.get(`/ticket/${guest.code}`, {
        headers: { "User-Agent": "WhatsApp/2.24.6.77 A" },
      })
    ).status(),
  ).toBe(404);
  expect(
    (
      await (
        await request.post("/api/checkin", { data: { code: guest.code } })
      ).json()
    ).status,
  ).toBe("not_found");
});

test("permission and duplicate-key errors are safe JSON errors, not HTML pages", async ({
  request,
}) => {
  await control(request, "/database/fail", { commands: ["find"], code: 13 });
  const denied = await request.get("/api/guests");
  expect(denied.status()).toBe(503);
  expect((await denied.json()).code).toBe("DATABASE_ACCESS_DENIED");
  await control(request, "/database/fail", {
    commands: ["insert"],
    code: 11000,
  });
  const collision = await request.post("/api/guests", {
    data: { name: "Conflict", type: "unscripted", qty: 1 },
  });
  expect(collision.status()).toBe(409);
  expect((await collision.json()).code).toBe("TICKET_CONFLICT");
});

test("logout clears the session and subsequent admin access is rejected", async ({
  request,
}) => {
  expect((await request.post("/api/logout")).status()).toBe(200);
  expect((await request.get("/api/guests")).status()).toBe(401);
});
