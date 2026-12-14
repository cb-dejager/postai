import type { ClientProfileDto, Country, SenderInfo } from "@/lib/types";

/**
 * User Knowledge profile ("Mijn gegevens").
 *
 * Storage is isolated behind the `ProfileRepository` interface. Today it uses
 * browser localStorage. To move to Supabase later, implement the same interface
 * (e.g. `supabaseProfileRepository` querying a `profiles` table keyed by auth.uid())
 * and switch the export at the bottom of this file. No UI code has to change.
 */

export interface ProfileReference {
  id: string;
  label: string;
  value: string;
}

export interface Profile {
  fullName: string;
  street: string;
  postalCode: string;
  city: string;
  country: Country;
  email: string;
  phone: string;
  birthDate: string;
  references: ProfileReference[];
  /** Optional handwritten signature saved as a transparent PNG data URL. */
  signatureDataUrl?: string | null;
}

export type ProfileStorage = "device" | "memory";

export interface ProfileRepository {
  get(userId: string, email: string): Promise<Profile | null>;
  save(userId: string, profile: Profile): Promise<ProfileStorage>;
  clear(userId: string): Promise<void>;
}

const LEGACY_KEY = "postai.profile.v1";
const keyFor = (userId: string) => `postai.profile.v2.${userId}`;
const temporaryProfiles = new Map<string, Profile>();

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function sanitizeProfile(value: unknown): Profile | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const references = Array.isArray(raw.references)
    ? raw.references
        .filter((ref): ref is Record<string, unknown> => Boolean(ref) && typeof ref === "object")
        .map((ref) => ({
          id: str(ref.id) || crypto.randomUUID(),
          label: str(ref.label),
          value: str(ref.value),
        }))
    : [];

  return {
    fullName: str(raw.fullName),
    street: str(raw.street),
    postalCode: str(raw.postalCode),
    city: str(raw.city),
    country: raw.country === "NL" ? "NL" : "DE",
    email: str(raw.email),
    phone: str(raw.phone),
    birthDate: str(raw.birthDate),
    references,
    signatureDataUrl:
      typeof raw.signatureDataUrl === "string" && raw.signatureDataUrl.startsWith("data:image/png;base64,")
        ? raw.signatureDataUrl
        : null,
  };
}

/** Keep each signed-in account separate on shared devices, including the demo. */
export const localProfileRepository: ProfileRepository = {
  async get(userId, email) {
    if (typeof window === "undefined") return null;
    const temporary = temporaryProfiles.get(userId);
    if (temporary) return temporary;
    try {
      const store = window.localStorage;
      const raw = store.getItem(keyFor(userId));
      if (raw) return sanitizeProfile(JSON.parse(raw));
      // An older, unscoped profile must not be exposed to a different user.
      const legacy = store.getItem(LEGACY_KEY);
      if (legacy && email) {
        const previous = sanitizeProfile(JSON.parse(legacy));
        if (previous && previous.email.trim().toLowerCase() === email.trim().toLowerCase()) {
          store.setItem(keyFor(userId), JSON.stringify(previous));
          store.removeItem(LEGACY_KEY);
          return previous;
        }
      }
    } catch { /* Sandboxed browser or malformed legacy profile. */ }
    return null;
  },
  async save(userId, profile) {
    if (typeof window === "undefined") throw new Error("Client profile storage only");
    try {
      window.localStorage.setItem(keyFor(userId), JSON.stringify(profile));
      temporaryProfiles.delete(userId);
      return "device";
    } catch {
      temporaryProfiles.set(userId, profile);
      return "memory";
    }
  },
  async clear(userId) {
    const temporary = temporaryProfiles.delete(userId);
    try {
      window.localStorage.removeItem(keyFor(userId));
    } catch (error) {
      if (!temporary) throw error;
    }
  },
};

/** Active repository. Swap this single export when connecting Supabase. */
export const profileRepository: ProfileRepository = localProfileRepository;

export const EMPTY_PROFILE: Profile = {
  fullName: "",
  street: "",
  postalCode: "",
  city: "",
  country: "DE",
  email: "",
  phone: "",
  birthDate: "",
  references: [],
};

/** Realistic sample so the app feels alive on first visit. */
export const SAMPLE_PROFILE: Profile = {
  fullName: "Jan de Vries",
  street: "Lindenstraße 14",
  postalCode: "52064",
  city: "Aachen",
  country: "DE",
  email: "jan.devries@example.com",
  phone: "+49 241 555 0148",
  birthDate: "14.03.1984",
  references: [
    { id: "sample-steuer", label: "Steuer-ID", value: "12 345 678 901" },
    { id: "sample-bsn", label: "BSN", value: "123456782" },
    { id: "sample-iban", label: "IBAN", value: "DE89 3704 0044 0532 0130 00" },
    { id: "sample-klant", label: "Klantnummer", value: "KN-483920" },
  ],
};

export const REFERENCE_SUGGESTIONS = [
  "Steuer-ID",
  "BSN",
  "IBAN",
  "Polisnummer",
  "Klantnummer",
  "Zorgverzekeringsnummer",
  "Rentenversicherungsnummer",
];

export function isProfileComplete(profile: Profile): boolean {
  return (
    profile.fullName.trim().length > 1 &&
    profile.street.trim().length > 1 &&
    profile.postalCode.trim().length > 1 &&
    profile.city.trim().length > 1
  );
}

export function clientProfileToProfile(client: ClientProfileDto): Profile {
  return {
    fullName: client.fullName,
    street: client.street,
    postalCode: client.postalCode,
    city: client.city,
    country: client.country,
    email: client.email,
    phone: client.phone,
    birthDate: client.birthDate,
    references: client.references,
    signatureDataUrl: client.signatureDataUrl,
  };
}

export function profileToSender(profile: Profile): SenderInfo {
  return {
    name: profile.fullName.trim(),
    street: profile.street.trim(),
    postalCode: profile.postalCode.trim(),
    city: profile.city.trim(),
    country: profile.country,
    email: profile.email.trim(),
    phone: profile.phone.trim(),
    signatureDataUrl: profile.signatureDataUrl || null,
  };
}
