import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  decryptStoredSecret,
  encryptStoredSecret,
} from "../src/lib/secure-settings";

const env = process.env as Record<string, string | undefined>;
const previousNodeEnv = env.NODE_ENV;
const previousKey = env.POSTAI_SETTINGS_ENCRYPTION_KEY;

afterEach(() => {
  if (previousNodeEnv === undefined) delete env.NODE_ENV;
  else env.NODE_ENV = previousNodeEnv;
  if (previousKey === undefined) delete env.POSTAI_SETTINGS_ENCRYPTION_KEY;
  else env.POSTAI_SETTINGS_ENCRYPTION_KEY = previousKey;
});

describe("stored provider secret encryption", () => {
  it("round-trips secrets using an authenticated encrypted representation", () => {
    env.NODE_ENV = "production";
    env.POSTAI_SETTINGS_ENCRYPTION_KEY = "ab".repeat(32);

    const secret = "sk_live_do-not-log-this-value";
    const encrypted = encryptStoredSecret(secret);

    assert.notEqual(encrypted, secret);
    assert.match(encrypted, /^enc:v1:/);
    assert.equal(decryptStoredSecret(encrypted), secret);
  });

  it("rejects modified ciphertext and an invalid key", () => {
    env.NODE_ENV = "production";
    env.POSTAI_SETTINGS_ENCRYPTION_KEY = "ab".repeat(32);
    const encrypted = encryptStoredSecret("private-provider-secret");
    const [prefix, iv, tag, data] = encrypted.split(":");
    const replacement = data![0] === "A" ? "B" : "A";
    const tampered = `${prefix}:${iv}:${tag}:${replacement}${data!.slice(1)}`;

    assert.throws(() => decryptStoredSecret(tampered));
    env.POSTAI_SETTINGS_ENCRYPTION_KEY = "not-a-32-byte-key";
    assert.throws(() => decryptStoredSecret(encrypted), /32-byte hex key/);
  });

  it("fails closed on legacy plaintext in production, but permits local migration", () => {
    env.NODE_ENV = "production";
    assert.throws(
      () => decryptStoredSecret("legacy-secret"),
      /plaintext provider secret in production/,
    );

    env.NODE_ENV = "development";
    assert.equal(decryptStoredSecret("legacy-secret"), "legacy-secret");
  });

  it("treats missing values as unconfigured", () => {
    assert.equal(decryptStoredSecret(null), null);
    assert.equal(decryptStoredSecret(undefined), null);
    assert.equal(decryptStoredSecret(""), null);
  });
});
