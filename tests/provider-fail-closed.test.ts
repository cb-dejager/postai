import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";
import { ProviderNotConfiguredError } from "../src/lib/provider-errors";

const env = process.env as Record<string, string | undefined>;
const previousDatabaseUrl = env.DATABASE_URL;
let generateLetterFromDocument: typeof import("../src/lib/letters/ai").generateLetterFromDocument;
let fillFormFromDocument: typeof import("../src/lib/letters/forms").fillFormFromDocument;
let isProviderRecentlyVerified: typeof import("../src/lib/system-settings").isProviderRecentlyVerified;
let invalidateSettingsCache: typeof import("../src/lib/system-settings").invalidateSettingsCache;

before(async () => {
  // The tested fail-closed paths only need settings lookup to return no row.
  // A local unreachable URL lets the module initialize without requiring a real DB.
  env.DATABASE_URL ??= "postgresql://test:test@127.0.0.1:1/test";
  const [ai, forms, settings] = await Promise.all([
    import("../src/lib/letters/ai"),
    import("../src/lib/letters/forms"),
    import("../src/lib/system-settings"),
  ]);
  generateLetterFromDocument = ai.generateLetterFromDocument;
  fillFormFromDocument = forms.fillFormFromDocument;
  isProviderRecentlyVerified = settings.isProviderRecentlyVerified;
  invalidateSettingsCache = settings.invalidateSettingsCache;
});

after(() => {
  if (previousDatabaseUrl === undefined) delete env.DATABASE_URL;
  else env.DATABASE_URL = previousDatabaseUrl;
});
const previousNodeEnv = env.NODE_ENV;
const previousOpenAiKey = env.OPENAI_API_KEY;
const previousAiProvider = env.AI_PROVIDER;
const previousOllamaModel = env.OLLAMA_MODEL;

afterEach(() => {
  if (previousNodeEnv === undefined) delete env.NODE_ENV;
  else env.NODE_ENV = previousNodeEnv;
  if (previousOpenAiKey === undefined) delete env.OPENAI_API_KEY;
  else env.OPENAI_API_KEY = previousOpenAiKey;
  if (previousAiProvider === undefined) delete env.AI_PROVIDER;
  else env.AI_PROVIDER = previousAiProvider;
  if (previousOllamaModel === undefined) delete env.OLLAMA_MODEL;
  else env.OLLAMA_MODEL = previousOllamaModel;
  invalidateSettingsCache();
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
  it("accepts only a recent, non-future provider verification timestamp", () => {
    const now = Date.now();
    assert.equal(isProviderRecentlyVerified(new Date(now - 60_000).toISOString()), true);
    assert.equal(isProviderRecentlyVerified(new Date(now - 31 * 24 * 60 * 60 * 1000).toISOString()), false);
    assert.equal(isProviderRecentlyVerified(new Date(now + 60_000).toISOString()), false);
    assert.equal(isProviderRecentlyVerified("not-a-date"), false);
    assert.equal(isProviderRecentlyVerified(null), false);
  });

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
    invalidateSettingsCache();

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

  it("does not silently fall back from Ollama to a configured OpenAI key", async () => {
    env.NODE_ENV = "production";
    env.AI_PROVIDER = "ollama";
    env.OLLAMA_MODEL = "";
    env.OPENAI_API_KEY = "sk-test-must-not-be-used";
    invalidateSettingsCache();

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
      (error: unknown) => error instanceof ProviderNotConfiguredError && error.provider === "ollama",
    );
  });
});
