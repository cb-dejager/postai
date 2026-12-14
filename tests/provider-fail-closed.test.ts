import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { generateLetterFromDocument } from "../src/lib/letters/ai";
import { fillFormFromDocument } from "../src/lib/letters/forms";
import { ProviderNotConfiguredError } from "../src/lib/provider-errors";

const env = process.env as Record<string, string | undefined>;
const previousNodeEnv = env.NODE_ENV;
const previousOpenAiKey = env.OPENAI_API_KEY;

afterEach(() => {
  if (previousNodeEnv === undefined) delete env.NODE_ENV;
  else env.NODE_ENV = previousNodeEnv;
  if (previousOpenAiKey === undefined) delete env.OPENAI_API_KEY;
  else env.OPENAI_API_KEY = previousOpenAiKey;
});

const profile = {
  fullName: "Synthetic User",
  street: "Test Street 1",
  postalCode: "1234 AB",
  city: "Teststad",
  country: "NL" as const,
  email: "synthetic@example.invalid",
  phone: "",
  birthDate: "",
  references: [],
};
const document = {
  buffer: Buffer.from("synthetic test document"),
  mimeType: "application/pdf",
  fileName: "synthetic.pdf",
};

describe("production AI provider behavior", () => {
  it("does not return a sample letter when OpenAI is unconfigured", async () => {
    env.NODE_ENV = "production";
    delete env.OPENAI_API_KEY;

    await assert.rejects(
      generateLetterFromDocument({
        demoAccount: false,
        locale: "nl",
        document,
        instruction: "",
        profile,
        contact: null,
        today: "2026-12-02",
      }),
      (error: unknown) =>
        error instanceof ProviderNotConfiguredError &&
        error.provider === "openai",
    );
  });

  it("does not return a sample form when OpenAI is unconfigured", async () => {
    env.NODE_ENV = "production";
    delete env.OPENAI_API_KEY;

    await assert.rejects(
      fillFormFromDocument({
        demoAccount: false,
        locale: "nl",
        document,
        instruction: "",
        profile,
        today: "2026-12-02",
      }),
      (error: unknown) =>
        error instanceof ProviderNotConfiguredError &&
        error.provider === "openai",
    );
  });
});
