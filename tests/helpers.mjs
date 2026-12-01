import { expect } from "@playwright/test";
import { MongoClient } from "mongodb";
export const controlURL = process.env.TEST_CONTROL_URL;
export async function control(request, path, data = {}) {
  const response = await request.post(`${controlURL}${path}`, { data });
  expect(response.ok()).toBeTruthy();
  return response.json();
}
export async function inbox(request, email) {
  const response = await request.get(`${controlURL}/messages`);
  const { messages } = await response.json();
  return email
    ? messages.filter((message) => message.to.includes(email))
    : messages;
}
export async function login(request) {
  const response = await request.post("/api/login", {
    data: { password: "isolated-system-test-password" },
  });
  expect(response.status()).toBe(200);
}
export async function add(request, overrides = {}) {
  const response = await request.post("/api/guests", {
    data: {
      name: "Test Guest",
      email: "buyer@example.test",
      type: "unscripted",
      qty: 1,
      ...overrides,
    },
  });
  expect(response.status(), await response.text()).toBe(201);
  return (await response.json()).guests;
}
export async function database(action) {
  const uri = process.env.TEST_MONGODB_URI;
  if (
    !uri ||
    !new URL(uri).pathname.startsWith("/december_test_") ||
    new URL(uri).hostname !== "127.0.0.1"
  )
    throw new Error("Unsafe test database");
  const client = new MongoClient(uri);
  try {
    await client.connect();
    return await action(client.db());
  } finally {
    await client.close();
  }
}
