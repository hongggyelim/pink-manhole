import { createBrowserClient } from "@supabase/ssr";
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Browser client (publishable key) that shares the cookie session. When the admin is signed in
 * in the same browser, queries run as the admin and RLS returns hidden/deleted reports too,
 * so never use this for public lists: use `createPublicBrowserClient()`.
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}

let publicClient: SupabaseClient | null = null;

/** Session-less browser client for public reads: always anon, so RLS shows only public data. */
export function createPublicBrowserClient() {
  publicClient ??= createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "pm-public" } },
  );
  return publicClient;
}
