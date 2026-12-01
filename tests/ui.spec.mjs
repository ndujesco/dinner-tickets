import { test, expect } from "@playwright/test";
import { add, control, login, inbox } from "./helpers.mjs";

test.beforeEach(async ({ request }) => {
  await control(request, "/reset");
});
async function signIn(page) {
  await page.goto("/login");
  await page.getByLabel("Team password").fill("isolated-system-test-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(
    page.getByText("The list is empty", { exact: true }),
  ).toBeVisible();
}
async function create(
  page,
  name = "Browser Buyer",
  email = "browser@example.test",
) {
  await page.getByRole("textbox", { name: "Guest full name" }).fill(name);
  await page
    .getByRole("textbox", { name: "Guest email address (optional)" })
    .fill(email);
  await page.getByRole("button", { name: "Add to list", exact: true }).click();
  await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
}
async function openActions(page, name = "Browser Buyer") {
  await page
    .getByRole("button", { name: `Options for ${name}`, exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
}

test("sign-in handles invalid credentials, successful login, and sign-out", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page).toHaveTitle("Team access | December Unscripted");
  await page.getByLabel("Team password").fill("wrong");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "Wrong password",
  );
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeEnabled();
  await page.getByLabel("Team password").fill("isolated-system-test-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test("the reported guest-add workflow works through the real API and MongoDB", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await signIn(page);
  await page.getByRole("button", { name: /Picasso Pass/ }).click();
  await page.getByRole("button", { name: "One ticket more" }).click();
  await create(page, "Chinazo Test", "chinazo@example.test");
  await expect(
    page.getByText("Chinazo Test (guest 2)", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Everyone \(2\)/ }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test("quantity bounds, search, tabs and unknown search results behave correctly", async ({
  page,
}) => {
  await signIn(page);
  await expect(
    page.getByRole("button", { name: "One ticket less" }),
  ).toBeDisabled();
  for (let i = 1; i < 10; i++)
    await page.getByRole("button", { name: "One ticket more" }).click();
  await expect(
    page.getByRole("button", { name: "One ticket more" }),
  ).toBeDisabled();
  for (let i = 1; i < 10; i++)
    await page.getByRole("button", { name: "One ticket less" }).click();
  await create(page);
  await page
    .getByRole("textbox", { name: "Search guests" })
    .fill("does not exist");
  await expect(page.getByText("No matches", { exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "Search guests" }).fill("browser@");
  await expect(page.getByText("Browser Buyer", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Checked in (0)", exact: true })
    .click();
  await expect(
    page.getByText("No arrivals yet", { exact: true }),
  ).toBeVisible();
});

test("API HTML errors and network failures preserve form values and release the Add button", async ({
  page,
}) => {
  await signIn(page);
  await page.route("**/api/guests", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({
          status: 500,
          contentType: "text/html",
          body: "<h1>Server error</h1>",
        })
      : route.continue(),
  );
  await page
    .getByRole("textbox", { name: "Guest full name" })
    .fill("Keep My Name");
  await page.getByRole("button", { name: "Add to list", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "The server could not complete this request",
  );
  await expect(
    page.getByRole("textbox", { name: "Guest full name" }),
  ).toHaveValue("Keep My Name");
  await expect(
    page.getByRole("button", { name: "Add to list", exact: true }),
  ).toBeEnabled();
  await page.unroute("**/api/guests");
  await page.route("**/api/guests", (route) =>
    route.request().method() === "POST"
      ? route.abort("failed")
      : route.continue(),
  );
  await page.getByRole("button", { name: "Add to list", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Could not reach the app",
  );
  await expect(
    page.getByRole("button", { name: "Add to list", exact: true }),
  ).toBeEnabled();
  await page.unroute("**/api/guests");
  await page.getByRole("button", { name: "Add to list", exact: true }).click();
  await expect(page.getByText("Keep My Name", { exact: true })).toBeVisible();
});

test("a failed initial guest-list load shows an error rather than claiming the list is empty", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("Team password").fill("isolated-system-test-password");
  await page.route("**/api/guests", (route) =>
    route.fulfill({
      status: 503,
      json: { error: "The guest database is unavailable." },
    }),
  );
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "The guest database is unavailable",
  );
  await expect(
    page.getByText("The list is empty", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Remind everyone", exact: true }),
  ).toBeDisabled();
  await page.unroute("**/api/guests");
  await page
    .getByRole("button", { name: "Retry loading", exact: true })
    .click();
  await expect(
    page.getByText("The list is empty", { exact: true }),
  ).toBeVisible();
});

test("edit dialog, keyboard focus, email changes and pass changes work end to end", async ({
  page,
}) => {
  await signIn(page);
  await create(page);
  const trigger = page.getByRole("button", {
    name: "Options for Browser Buyer",
    exact: true,
  });
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).focus();
  await page.keyboard.press("Tab");
  expect(
    await page.evaluate(
      () => !!document.activeElement?.closest('[role="dialog"]'),
    ),
  ).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await openActions(page);
  await page
    .getByRole("button", { name: "Edit guest or pass", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Edit guest", exact: true });
  await dialog.getByLabel("Name", { exact: true }).fill("Updated Buyer");
  await dialog
    .getByLabel("Email (optional)", { exact: true })
    .fill("updated@example.test");
  await dialog.getByRole("button", { name: /Kiddies Pass/ }).click();
  await dialog
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("Updated Buyer", { exact: true })).toBeVisible();
  await expect(
    page.getByText("updated@example.test", { exact: true }),
  ).toBeVisible();
});

test("failed deletion retains the guest, while a successful deletion removes it", async ({
  page,
}) => {
  await signIn(page);
  await create(page);
  await openActions(page);
  page.on("dialog", (dialog) => dialog.accept());
  await page.route("**/api/guests/*", (route) =>
    route.request().method() === "DELETE"
      ? route.fulfill({
          status: 503,
          json: { error: "Deletion failed; retry." },
        })
      : route.continue(),
  );
  await page
    .getByRole("button", { name: "Remove from list", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Deletion failed");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.unroute("**/api/guests/*");
  await page
    .getByRole("button", { name: "Remove from list", exact: true })
    .click();
  await expect(
    page.getByText("The list is empty", { exact: true }),
  ).toBeVisible();
});

test("email sends, resend labels, reminder confirmation and local delivery work", async ({
  page,
  request,
}) => {
  await signIn(page);
  await create(page);
  await page.getByRole("button", { name: "Send email", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Send again", exact: true }),
  ).toBeVisible();
  await expect
    .poll(async () => (await inbox(request, "browser@example.test")).length)
    .toBe(1);
  page.on("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("button", { name: "Remind everyone", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "Reminder sent to 1 buyer",
  );
  await expect
    .poll(async () => (await inbox(request, "browser@example.test")).length)
    .toBe(2);
});

test("guests with no email are prompted to add one instead of sending mail", async ({
  page,
}) => {
  await signIn(page);
  await create(page, "No Email", "");
  await page.getByRole("button", { name: "Send email", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Edit guest", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Email (optional)", { exact: true }),
  ).toHaveValue("");
});

test("manual scanner covers admission, duplicate, unknown and server failure states", async ({
  page,
  request,
}) => {
  await signIn(page);
  await login(request);
  const [guest] = await add(request, {
    name: "Scanner Guest",
    type: "kiddies",
  });
  await page.goto("/scan");
  const input = page.getByRole("textbox", { name: "Ticket code", exact: true });
  await input.fill(guest.code);
  await page.getByRole("button", { name: "Check in", exact: true }).click();
  await expect(page.getByText("✓ Welcome in", { exact: true })).toBeVisible();
  await expect(page.getByText("Kiddies Pass", { exact: true })).toBeVisible();
  await expect(page.getByText("✓ Welcome in", { exact: true })).toHaveCount(0);
  await input.fill(`${process.env.TEST_APP_URL}/ticket/${guest.code}`);
  await page.getByRole("button", { name: "Check in", exact: true }).click();
  await expect(
    page.getByText("Already checked in", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Already checked in", { exact: true }),
  ).toHaveCount(0);
  await input.fill("UNKNOWN");
  await page.getByRole("button", { name: "Check in", exact: true }).click();
  await expect(
    page.getByText("✕ Not on the list", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("✕ Not on the list", { exact: true }),
  ).toHaveCount(0);
  await page.route("**/api/checkin", (route) =>
    route.fulfill({ status: 503, json: { error: "Database unavailable" } }),
  );
  await input.fill("RETRY");
  await page.getByRole("button", { name: "Check in", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Could not check this pass",
  );
});

test("ticket page and missing-ticket page render without exposing private QRs in share metadata", async ({
  page,
  request,
}) => {
  await login(request);
  const [guest] = await add(request, { name: "Public Ticket Guest" });
  await page.goto(`/ticket/${guest.code}`);
  await expect(page).toHaveTitle(/Unscripted Pass for Public Ticket Guest/);
  await expect(
    page.getByRole("button", { name: "Copy link", exact: true }),
  ).toBeVisible();
  await page.locator("img").evaluate((image) => image.decode());
  expect(
    await page.locator('meta[property="og:image"]').getAttribute("content"),
  ).not.toContain("/api/ticket/");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  const missing = await page.goto("/ticket/MISSINGCODE");
  expect(missing.status()).toBe(404);
  await expect(
    page.getByText("We couldn’t find that page.", { exact: true }),
  ).toBeVisible();
});

test("expired sessions during a mutation lead back to sign-in", async ({
  page,
}) => {
  await signIn(page);
  await page.context().clearCookies();
  await page
    .getByRole("textbox", { name: "Guest full name" })
    .fill("Expired Session");
  await page.getByRole("button", { name: "Add to list", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
});
