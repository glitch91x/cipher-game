import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { SESSION_COOKIE, SESSION_TTL_DAYS } from "./constants";
import { getSessionSecret } from "./config";
import type { Profile } from "./db-types";
import { getAdminClient } from "./supabase/admin";
import { signSessionToken, verifySessionToken } from "./session-token";

const maxAgeSeconds = SESSION_TTL_DAYS * 24 * 60 * 60;

export async function setSessionCookie(userId: string): Promise<void> {
  const store = await cookies();
  const token = signSessionToken(userId, getSessionSecret(), {
    ttlMs: maxAgeSeconds * 1000,
  });

  store.set({
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeSeconds,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set({
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = verifySessionToken(token, getSessionSecret());
  if (!session) return null;

  const { data, error } = await getAdminClient()
    .from("profiles")
    .select("id, username, college_id, created_at")
    .eq("id", session.userId)
    .maybeSingle();

  if (error) {
    throw new Error(`Could not load the player profile: ${error.message}`);
  }

  return (data as Profile | null) ?? null;
});

export async function requireProfile(): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/");
  return profile;
}
