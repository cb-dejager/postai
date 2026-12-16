import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  clientIp,
  guestKey,
  peekRateLimit,
  rateLimit,
  resetRateLimit,
} from "../src/lib/rate-limit";

const WINDOW = 60_000;

describe("in-memory sliding-window rate limiter", () => {
  it("allows exactly `limit` attempts inside the window and then blocks", () => {
    const key = `unit-allowed-${Math.random()}`;
    for (let i = 0; i < 3; i++) {
      const result = rateLimit(key, 3, WINDOW);
      assert.equal(result.allowed, true);
      assert.equal(result.remaining, 3 - (i + 1));
    }
    const blocked = rateLimit(key, 3, WINDOW);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.remaining, 0);
    assert.ok(blocked.retryAfterSeconds >= 1);
    assert.ok(blocked.retryAfterSeconds <= WINDOW / 1000);
  });

  it("peek reports exhaustion without consuming an attempt", () => {
    const key = `unit-peek-${Math.random()}`;
    rateLimit(key, 2, WINDOW);
    rateLimit(key, 2, WINDOW);

    const first = peekRateLimit(key, 2, WINDOW);
    const second = peekRateLimit(key, 2, WINDOW);
    assert.equal(first.allowed, false);
    assert.equal(second.allowed, false);

    // Still exhausted after repeated peeks — peeks never add attempts.
    assert.equal(peekRateLimit(key, 2, WINDOW).allowed, false);

    // Once the window drains, the budget is full again.
    resetRateLimit(key);
    assert.equal(peekRateLimit(key, 2, WINDOW).allowed, true);
    assert.equal(peekRateLimit(key, 2, WINDOW).remaining, 2);
  });

  it("expires attempts once they leave the window", (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_000_000 });
    const key = "unit-expiry";
    try {
      assert.equal(rateLimit(key, 1, WINDOW).allowed, true);
      assert.equal(rateLimit(key, 1, WINDOW).allowed, false);

      t.mock.timers.setTime(1_000_000 + WINDOW + 1);
      assert.equal(peekRateLimit(key, 1, WINDOW).allowed, true);
    } finally {
      resetRateLimit(key);
      t.mock.timers.reset();
    }
  });

  it("resetRateLimit clears only the requested key", () => {
    const a = `unit-reset-a-${Math.random()}`;
    const b = `unit-reset-b-${Math.random()}`;
    rateLimit(a, 1, WINDOW);
    rateLimit(b, 1, WINDOW);

    resetRateLimit(a);
    assert.equal(peekRateLimit(a, 1, WINDOW).allowed, true);
    assert.equal(peekRateLimit(b, 1, WINDOW).allowed, false);
    resetRateLimit(b);
  });

  it("keeps separate budgets per key", () => {
    const one = `unit-sep-1-${Math.random()}`;
    const two = `unit-sep-2-${Math.random()}`;
    assert.equal(rateLimit(one, 1, WINDOW).allowed, true);
    assert.equal(rateLimit(two, 1, WINDOW).allowed, true);
    assert.equal(rateLimit(one, 1, WINDOW).allowed, false);
    resetRateLimit(one);
    resetRateLimit(two);
  });
});

describe("client fingerprints for anonymous endpoints", () => {
  it("uses the rightmost forwarded-for hop (added by the trusted proxy), not a forgeable one", () => {
    // An attacker may prepend any value; the proxy appends the real client last.
    const appended = new Request("http://localhost/api", {
      headers: { "x-forwarded-for": "66.102.0.99, 203.0.113.7" },
    });
    assert.equal(clientIp(appended), "203.0.113.7");

    // A proxy that overwrites X-Forwarded-For yields a single, correct hop.
    const overwritten = new Request("http://localhost/api", {
      headers: { "x-forwarded-for": "203.0.113.7" },
    });
    assert.equal(clientIp(overwritten), "203.0.113.7");

    const realIp = new Request("http://localhost/api", { headers: { "x-real-ip": "198.51.100.4" } });
    assert.equal(clientIp(realIp), "198.51.100.4");

    assert.equal(clientIp(new Request("http://localhost/api")), "unknown");
  });

  it("fingerprints IP plus a coarse user agent so one browser cannot rotate freely", () => {
    const req = new Request("http://localhost/api", {
      headers: { "x-forwarded-for": "203.0.113.7", "user-agent": "PostAI test agent" },
    });
    assert.equal(guestKey(req), "203.0.113.7|PostAI test agent");
    assert.notEqual(guestKey(req), guestKey(new Request("http://localhost/api")));
  });
});
