import { createPrivateKey, createSign } from "node:crypto";

/**
 * Builds the Apple "client_secret" — a short-lived ES256 JWT signed with the
 * .p8 key downloaded from the Apple Developer portal. Pure function so the
 * signature format can be unit-tested without any network access.
 */

function base64url(value: string | Buffer): string {
  return Buffer.from(value).toString("base64url");
}

/**
 * Apple's token endpoint expects JOSE raw signatures (r||s, 32+32 bytes for
 * P-256) while node:crypto produces ASN.1 DER — convert between the two.
 */
export function derToRawSignature(der: Buffer): Buffer {
  // SEQUENCE { INTEGER r, INTEGER s }
  let offset = 2; // skip sequence tag + length (signature lengths stay < 128 bytes)
  if (der[1] & 0x80) offset += (der[1] & 0x7f); // long-form length
  const readInt = (): Buffer => {
    if (der[offset] !== 0x02) throw new Error("invalid DER signature");
    const len = der[offset + 1];
    let start = offset + 2;
    let end = start + len;
    offset = end;
    let bytes = der.subarray(start, end);
    while (bytes.length > 32 && bytes[0] === 0x00) bytes = bytes.subarray(1);
    if (bytes.length > 32) throw new Error("invalid DER integer");
    return Buffer.concat([Buffer.alloc(32 - bytes.length), bytes]);
  };
  const r = readInt();
  const s = readInt();
  return Buffer.concat([r, s]);
}

export function rawSignatureToDer(raw: Buffer): Buffer {
  const int = (half: Buffer): Buffer => {
    let start = 0;
    while (start < half.length - 1 && half[start] === 0x00) start++;
    let bytes = half.subarray(start);
    if (bytes[0] & 0x80) bytes = Buffer.concat([Buffer.from([0x00]), bytes]);
    return Buffer.concat([Buffer.from([0x02, bytes.length]), bytes]);
  };
  const r = int(raw.subarray(0, 32));
  const s = int(raw.subarray(32, 64));
  const body = Buffer.concat([r, s]);
  return Buffer.concat([Buffer.from([0x30, body.length]), body]);
}

export function appleClientSecret(input: {
  teamId: string;
  clientId: string;
  keyId: string;
  privateKeyP8: string;
  now?: number;
}): string {
  const now = input.now ?? Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "ES256", kid: input.keyId }));
  const payload = base64url(
    JSON.stringify({
      iss: input.teamId,
      iat: now,
      exp: now + 600,
      aud: "https://appleid.apple.com",
      sub: input.clientId,
    }),
  );
  const data = `${header}.${payload}`;
  const key = createPrivateKey({ key: input.privateKeyP8, format: "pem" });
  const signer = createSign("SHA256");
  signer.update(data);
  const signature = derToRawSignature(signer.sign(key));
  return `${data}.${base64url(signature)}`;
}
