"use client";

import { useCallback, useEffect, useState } from "react";
import { useAppUser } from "@/components/auth/app-session";
import { EMPTY_PROFILE, profileRepository, SAMPLE_PROFILE, type Profile } from "@/lib/profile/repository";

interface ProfileState {
  profile: Profile;
  isSample: boolean;
  status: "loading" | "ready";
}

/** The local profile belongs to the signed-in account, not the browser as a whole. */
export function useProfile() {
  const user = useAppUser();
  const id = user?.id;
  const name = user?.name;
  const email = user?.email;
  const [state, setState] = useState<ProfileState>({ profile: EMPTY_PROFILE, isSample: false, status: "loading" });

  useEffect(() => {
    let active = true;
    if (id && email) {
      profileRepository.get(id, email).then((stored) => {
        if (!active) return;
        const demo = email === "demo@postai.app";
        const initial = demo ? SAMPLE_PROFILE : { ...EMPTY_PROFILE, fullName: name ?? "", email };
        setState({ profile: stored ?? initial, isSample: demo && !stored, status: "ready" });
      });
    }
    return () => { active = false; };
  }, [id, email, name]);

  const save = useCallback(async (next: Profile) => {
    if (!id) throw new Error("Missing session");
    const storage = await profileRepository.save(id, next);
    setState({ profile: next, isSample: false, status: "ready" });
    return storage;
  }, [id]);

  const reset = useCallback(async () => {
    if (!id) throw new Error("Missing session");
    await profileRepository.clear(id);
    setState({ profile: EMPTY_PROFILE, isSample: false, status: "ready" });
  }, [id]);

  return { ...state, save, reset };
}
