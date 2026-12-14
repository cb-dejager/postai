import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const PREFIX = "enc:v1:";
const IV_BYTES = 12;
const TAG_BYTES = 16;

function encryptionKey(): Buffer {
  const encoded = process.env.POSTAI_SETTINGS_ENCRYPTION_KEY;
  if (!encoded || !/^[a-f\d]{64}$/i.test(encoded)) {
    throw new Error("POSTAI_SETTINGS_ENCRYPTION_KEY must be a 32-byte hex key");
  }
  return Buffer.from(encoded, "hex");
}

/** AES-256-GCM authenticated encryption for provider secrets stored in Postgres. */
export function encryptStoredSecret(value: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("base64")}:${tag.toString("base64")}:${ciphertext.toString("base64")}`;
}

/**
 * Legacy plaintext rows are accepted only in non-production while migrating a
 * pre-encryption local database. Production fails closed instead of exposing or
 * silently trusting a plaintext secret.
 */
export function decryptStoredSecret(
  value: string | null | undefined,
): string | null {
  if (!value) return null;
  if (!value.startsWith(PREFIX)) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "Refusing to read a plaintext provider secret in production",
      );
    }
    return value;
  }

  const parts = value.slice(PREFIX.length).split(":");
  if (parts.length !== 3)
    throw new Error("Stored provider secret is malformed");
  const [ivBase64, tagBase64, ciphertextBase64] = parts;
  const iv = Buffer.from(ivBase64!, "base64");
  const tag = Buffer.from(tagBase64!, "base64");
  const ciphertext = Buffer.from(ciphertextBase64!, "base64");
  if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) {
    throw new Error("Stored provider secret is malformed");
  }
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]).toString("utf8");
}
