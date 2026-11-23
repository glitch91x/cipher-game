/**
 * Browser-side Supabase client helper.
 *
 * Uses @supabase/ssr's createBrowserClient which automatically manages
 * cookies for session persistence. The PUBLISHABLE key is intentionally
 * exposed here — it only grants what RLS policies allow.
 *
 * NEVER import or use the service_role key in browser code.
 */
import { createBrowserClient } from "@supabase/ssr";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

export const createClient = () =>
  createBrowserClient(supabaseUrl, supabaseKey);
