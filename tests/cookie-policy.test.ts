import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isHttpsRequest } from "../src/lib/auth/cookies";

/**
 * The cookie policy (Secure / SameSite=None vs SameSite=Lax) hinges on this
 * heuristic, so its decision table is pinned down here. Changing behaviour
 * means changing these expectations on purpose.
 */
describe("isHttpsRequest decision table", () => {
  const base = (headers: Record<string, string> = {}) =>
    new Request("http://localhost:3000/api/auth/login", { method: "POST", headers });

  it("keeps plain local development on SameSite=Lax cookies", async () => {
    assert.equal(await isHttpsRequest(base()), false);
    assert.equal(
      await isHttpsRequest(base({ host: "localhost:3000" })),
      false,
    );
    assert.equal(
      await isHttpsRequest(base({ host: "127.0.0.1:3000", origin: "http://127.0.0.1:3000" })),
      false,
    );
  });

  it("trusts an https forwarded proto or origin", async () => {
    assert.equal(await isHttpsRequest(base({ "x-forwarded-proto": "https" })), true);
    assert.equal(await isHttpsRequest(base({ forwarded: "for=1.2.3.4;proto=https" })), true);
    assert.equal(await isHttpsRequest(base({ origin: "https://postai.example.com" })), true);
    assert.equal(await isHttpsRequest(base({ referer: "https://postai.example.com/generator" })), true);
  });

  it("treats a non-local host without an explicit http origin as https", async () => {
    assert.equal(await isHttpsRequest(base({ host: "postai.example.com" })), true);
    assert.equal(await isHttpsRequest(base({ "x-forwarded-host": "postai.example.com" })), true);
  });

  it("does not upgrade a request that declares a plain-http origin", async () => {
    assert.equal(
      await isHttpsRequest(base({ host: "postai.example.com", origin: "http://postai.example.com" })),
      false,
    );
  });

  it("uses the configured public URL when present", async () => {
    const previous = process.env.NEXT_PUBLIC_APP_URL;
    try {
      process.env.NEXT_PUBLIC_APP_URL = "https://postai.example.com";
      assert.equal(await isHttpsRequest(base({ host: "localhost:3000" })), true);
      process.env.NEXT_PUBLIC_APP_URL = "";
      assert.equal(await isHttpsRequest(base({ host: "localhost:3000" })), false);
    } finally {
      if (previous === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
      else process.env.NEXT_PUBLIC_APP_URL = previous;
    }
  });
});
