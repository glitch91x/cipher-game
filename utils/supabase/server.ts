/**
 * Server-side Supabase client helper (Next.js / SSR).
 *
 * Uses @supabase/ssr so cookies are forwarded from the incoming request
 * to the Supabase client. The PUBLISHABLE key is used here — it is safe
 * to include in server-rendered pages because it only grants access that
 * RLS policies explicitly allow.
 *
 * NEVER use the service_role key in this file.
 */
import { createServerClient } from "@supabase/ssr";
import type { ReadonlyRequestCookies } from "next/dist/server/web/spec-extension/adapters/request-cookies";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

export type CookieStore = ReadonlyRequestCookies | Awaited<ReturnType<typeof import("next/headers").cookies>>;

export const createClient = (cookieStore: CookieStore) => {
  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          // cookiesToSet is an array of { name, value, options }
          cookiesToSet.forEach(({ name, value, options }) =>
            (cookieStore as ReturnType<typeof import("next/headers").cookies> extends Promise<infer C> ? C : never & { set: (...args: unknown[]) => void }).set?.(name, value, options)
          );
        } catch {
          // Called from a Server Component — cookies are read-only.
          // Middleware is responsible for refreshing sessions.
        }
      },
    },
  });
};
