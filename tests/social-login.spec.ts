import { expect, test } from "@playwright/test";

const baseURL = "http://localhost:3000";
test.use({ baseURL });

const localDatabase = ["localhost", "127.0.0.1"].includes(
  new URL(process.env.DATABASE_URL ?? "postgresql://absent").hostname,
);

const emptyCredentials = {
  googleClientId: "",
  googleClientSecret: "",
  appleClientId: "",
  appleTeamId: "",
  appleKeyId: "",
  appleSecret: "",
};

const testCredentials = {
  googleClientId: "cid.apps.googleusercontent.com",
  googleClientSecret: "GOCSPX-synthetic-only",
  appleClientId: "nl.collabrains.postai.test",
  appleTeamId: "SYNTHET123",
  appleKeyId: "KEYSYNTH1",
  appleSecret: "-----BEGIN PRIVATE KEY-----\nsynthetic\n-----END PRIVATE KEY-----",
};

test("social login buttons follow the admin Google/Apple credentials", async ({
  page,
  request,
}) => {
  const password = process.env.ADMIN_PASSWORD;
  test.skip(
    !localDatabase || !process.env.DATABASE_URL || !password,
    "Requires an isolated local DB plus the test-only admin password",
  );

  const adminLogin = await request.post("/api/admin/login", {
    data: { password },
  });
  expect(adminLogin.status()).toBe(200);

  try {
    // Start from a clean slate: no provider configured → no buttons, and the
    // entry route bounces back to /login.
    const cleared = await request.patch("/api/admin/settings", {
      data: emptyCredentials,
    });
    expect(cleared.status()).toBe(200);

    await page.goto("/login");
    await expect(
      page.getByRole("button", { name: "Doorgaan met Google" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Doorgaan met Apple" }),
    ).toHaveCount(0);

    const bounce = await request.get("/api/auth/google", {
      maxRedirects: 0,
    });
    expect([301, 302, 303, 307, 308]).toContain(bounce.status());
    expect(bounce.headers()["location"]).toContain("/login");

    // Configure both providers via the admin settings API (masked secrets are
    // ignored server-side, plain values are stored encrypted).
    const saved = await request.patch("/api/admin/settings", {
      data: testCredentials,
    });
    expect(saved.status()).toBe(200);

    const dto = await (await request.get("/api/admin/settings")).json();
    expect(dto.googleLoginConfigured).toBe(true);
    expect(dto.appleLoginConfigured).toBe(true);
    expect(dto.googleClientSecretMasked).toContain("••••");
    expect(dto.appleSecretMasked).toContain("••••");

    // The sign-in form now offers both providers.
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Doorgaan met Google" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Doorgaan met Apple" }),
    ).toBeVisible();

    // The entry routes redirect to the providers with a CSRF state cookie.
    const googleStart = await request.get("/api/auth/google?next=/dashboard", {
      maxRedirects: 0,
    });
    expect([302, 303, 307, 308]).toContain(googleStart.status());
    const googleUrl = new URL(googleStart.headers()["location"]);
    expect(googleUrl.hostname).toBe("accounts.google.com");
    expect(googleUrl.searchParams.get("client_id")).toBe(
      testCredentials.googleClientId,
    );
    const state = googleUrl.searchParams.get("state");
    expect(state).toMatch(/^[a-f0-9]{32}$/);
    expect(googleStart.headers()["set-cookie"] ?? "").toContain(
      "postai_oauth=",
    );

    const appleStart = await request.get("/api/auth/apple", {
      maxRedirects: 0,
    });
    expect([302, 303, 307, 308]).toContain(appleStart.status());
    const appleUrl = new URL(appleStart.headers()["location"]);
    expect(appleUrl.hostname).toBe("appleid.apple.com");
    expect(appleUrl.searchParams.get("client_id")).toBe(
      testCredentials.appleClientId,
    );

    // A callback without a matching state cookie never signs anyone in.
    const forged = await request.get(
      "/api/auth/google/callback?code=deadbeef&state=deadbeefdeadbeefdeadbeefdeadbeef",
      { maxRedirects: 0 },
    );
    expect([302, 303, 307, 308]).toContain(forged.status());
    expect(forged.headers()["location"]).toContain("/login");
  } finally {
    // Leave the shared test database as we found it.
    await request.patch("/api/admin/settings", { data: emptyCredentials });
  }
});
