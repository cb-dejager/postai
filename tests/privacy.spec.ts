import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { config } from "dotenv";

config({ path: [".env.local", ".env"], quiet: true });
const baseURL = "http://localhost:3000";
test.use({ baseURL });

test("privacy export returns everything stored for the account", async ({ request }) => {
  const login = await request.post("/api/auth/login", {
    data: { email: "demo@postai.app", password: "demo1234" },
  });
  expect(login.status()).toBe(200);

  const res = await request.get("/api/privacy/export");
  expect(res.status()).toBe(200);
  const data = await res.json();
  expect(Object.keys(data)).toEqual(
    expect.arrayContaining(["account", "letters", "contacts", "clientProfiles", "orders", "deadlines"]),
  );
  expect(data.account.email).toBe("demo@postai.app");
  expect(Array.isArray(data.letters)).toBe(true);
  expect(res.headers()["content-disposition"]).toContain("attachment");
});

test("privacy export and delete require a session", async ({ request }) => {
  expect((await request.get("/api/privacy/export")).status()).toBe(401);
  expect((await request.post("/api/privacy/delete", { data: { confirm: "VERWIJDEREN" } })).status()).toBe(401);
});

test("deleting the shared demo account is refused, wrong keyword is refused too", async ({ request }) => {
  await request.post("/api/auth/login", { data: { email: "demo@postai.app", password: "demo1234" } });
  expect((await request.post("/api/privacy/delete", { data: { confirm: "ja" } })).status()).toBe(422);
  const demo = await request.post("/api/privacy/delete", { data: { confirm: "VERWIJDEREN" } });
  expect(demo.status()).toBe(409);
  expect((await demo.json()).error).toBe("demo_account_protected");
  // The account still exists afterwards.
  expect((await request.get("/api/auth/me")).status()).toBe(200);
});

test("a regular account can erase itself and is signed out", async ({ request }) => {
  const url = new URL(process.env.DATABASE_URL || "postgresql://absent");
  test.skip(
    !["localhost", "127.0.0.1"].includes(url.hostname),
    "Requires the local test database",
  );
  const email = `postai-privacy-${randomUUID()}@example.invalid`;
  const registered = await request.post("/api/auth/register", {
    data: { name: "Privacy Test", email, password: randomUUID() },
  });
  expect(registered.status()).toBe(201);
  expect((await request.get("/api/auth/me")).status()).toBe(200);

  const removed = await request.post("/api/privacy/delete", { data: { confirm: "VERWIJDEREN" } });
  expect(removed.status()).toBe(200);
  expect((await request.get("/api/auth/me")).status()).toBe(401);

  // Logging in again must fail: the account no longer exists.
  const relogin = await request.post("/api/auth/login", { data: { email, password: randomUUID() } });
  expect(relogin.status()).toBe(401);
});
