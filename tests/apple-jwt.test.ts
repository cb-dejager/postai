import { createPublicKey, createVerify, generateKeyPairSync } from "node:crypto";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  appleClientSecret,
  derToRawSignature,
  rawSignatureToDer,
} from "../src/lib/auth/apple-jwt";

test("appleClientSecret builds a verifiable ES256 JWT", () => {
  const { privateKey } = generateKeyPairSync("ec", {
    namedCurve: "prime256v1",
  });
  const p8 = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  const now = 1_700_000_000;

  const jwt = appleClientSecret({
    teamId: "TEAM123456",
    clientId: "nl.collabrains.postai",
    keyId: "KEY1234567",
    privateKeyP8: p8,
    now,
  });

  const [headerB64, payloadB64, signatureB64] = jwt.split(".");
  assert.ok(headerB64 && payloadB64 && signatureB64);

  const header = JSON.parse(
    Buffer.from(headerB64, "base64url").toString("utf8"),
  );
  const payload = JSON.parse(
    Buffer.from(payloadB64, "base64url").toString("utf8"),
  );

  assert.equal(header.alg, "ES256");
  assert.equal(header.kid, "KEY1234567");
  assert.equal(payload.iss, "TEAM123456");
  assert.equal(payload.sub, "nl.collabrains.postai");
  assert.equal(payload.aud, "https://appleid.apple.com");
  assert.equal(payload.iat, now);
  assert.equal(payload.exp, now + 600);

  // Apple expects JOSE raw r||s signatures; node verifies DER — convert back.
  const raw = Buffer.from(signatureB64, "base64url");
  assert.equal(raw.length, 64);
  const der = rawSignatureToDer(raw);
  const verifier = createVerify("SHA256");
  verifier.update(`${headerB64}.${payloadB64}`);
  const publicKey = createPublicKey(privateKey).export({
    type: "spki",
    format: "pem",
  });
  assert.equal(verifier.verify(publicKey, der), true);

  // The conversions round-trip losslessly.
  assert.deepEqual(derToRawSignature(der), raw);
});
