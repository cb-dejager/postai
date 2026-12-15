export class ProviderNotConfiguredError extends Error {
  readonly provider: "openai" | "ollama" | "stripe" | "smtp";

  constructor(provider: ProviderNotConfiguredError["provider"]) {
    super(`${provider} is not configured`);
    this.name = "ProviderNotConfiguredError";
    this.provider = provider;
  }
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}
