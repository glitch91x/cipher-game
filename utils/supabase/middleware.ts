/**
 * Supabase middleware helper for Next.js.
 *
 * Call this inside your root middleware.ts to keep user sessions
 * refreshed on every request. Without this, server components will
 * see stale tokens after they expire.
 *
 * Usage in middleware.ts:
 *   import { createClient } from '@/utils/supabase/middleware'
 *   export async function middleware(request: NextRequest) {
 *     return createClient(request)
 *   }
 *   export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] }
 */
import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

export const createClient = (request: NextRequest) => {
  // Start with an unmodified response; it will be replaced when cookies are set.
  let supabaseResponse = NextResponse.next({
    request: { headers: request.headers },
  });

  // createServerClient mutates cookies on the response — this is what
  // keeps the session alive across navigations.
  createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        // Mirror new cookies onto the request so the downstream handler sees them.
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        // Create a fresh response that carries the updated request headers.
        supabaseResponse = NextResponse.next({ request });
        // Write the new cookies onto the outgoing response.
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  return supabaseResponse;
};
