"use client";

import { useMemo, useState } from "react";
import { useI18n } from "@/i18n/provider";
import { useCollection } from "@/hooks/use-collection";
import { useProfile } from "@/hooks/use-profile";
import { clientProfileToProfile, EMPTY_PROFILE, profileToSender, type Profile } from "@/lib/profile/repository";
import type { ClientProfileDto, LetterDto } from "@/lib/types";

export const LOCAL_PROFILE_KEY = "local";
export const MISSING_PROFILE_KEY = "unavailable";
export const LOADING_PROFILE_KEY = "loading";

export interface SenderOption {
  key: string;
  label: string;
  subtitle: string;
  country: "NL" | "DE";
  profile: Profile;
  isLocal: boolean;
}

export function storedSenderKey(letter?: LetterDto | null, fallback?: string) {
  if (letter?.senderMissing) return MISSING_PROFILE_KEY;
  return letter?.senderProfileId || fallback || LOCAL_PROFILE_KEY;
}

/**
 * Re-resolve when a letter arrives asynchronously or the buyer chooses another
 * draft. A deleted/missing sender must never be replaced by a personal signature.
 */
export function useSenderProfiles(initialProfileId?: string, scope = "new") {
  const local = useProfile();
  const { t } = useI18n();
  const clients = useCollection<ClientProfileDto>("/api/profiles");
  const [choice, setChoice] = useState<{ key: string; scope: string } | null>(null);
  const defaultId = scope === "new" ? clients.items.find((client) => client.isDefault)?.id : undefined;
  const requested = choice?.scope === scope ? choice.key : initialProfileId || defaultId || LOCAL_PROFILE_KEY;
  const options = useMemo<SenderOption[]>(() => [
    {
      key: LOCAL_PROFILE_KEY,
      label: local.profile.fullName || t("nav.profile"),
      subtitle: [local.profile.postalCode, local.profile.city].filter(Boolean).join(" "),
      country: local.profile.country,
      profile: local.profile,
      isLocal: true,
    },
    ...clients.items.map((client) => ({
      key: client.id,
      label: client.label,
      subtitle: [client.fullName, client.city].filter(Boolean).join(" · "),
      country: client.country,
      profile: clientProfileToProfile(client),
      isLocal: false,
    })),
  ], [local.profile, clients.items, t]);
  const active = options.find((option) => option.key === requested);
  const loading = local.status !== "ready" || clients.isLoading;
  const missing = !active && !loading;
  const activeProfile = active?.profile ?? EMPTY_PROFILE;
  return {
    options,
    selectedKey: loading ? LOADING_PROFILE_KEY : active?.key ?? MISSING_PROFILE_KEY,
    profileId: active && !active.isLocal ? active.key : null,
    setSelectedKey: (key: string) => setChoice({ key, scope }),
    activeProfile,
    isLocal: active?.isLocal ?? false,
    sender: profileToSender(activeProfile),
    isLocalSample: Boolean(active?.isLocal && local.isSample),
    ready: !loading && !missing,
    loading,
    missing,
  };
}
