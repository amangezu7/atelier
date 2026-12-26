/**
 * Backend switch, readable on server and client.
 * NEXT_PUBLIC_DATA_BACKEND=supabase turns on Supabase auth, Postgres and Storage.
 * Anything else (or unset) keeps the single-user local JSON store.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
/** The public client key: "publishable" (sb_publishable_…) or the legacy anon JWT. Never the service-role key. */
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const isSupabase = () => process.env.NEXT_PUBLIC_DATA_BACKEND === "supabase";

export function assertSupabaseConfig() {
  if (!SUPABASE_URL || !SUPABASE_KEY)
    throw new Error("NEXT_PUBLIC_DATA_BACKEND=supabase but NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY are not set. See README → Supabase.");
}

export const PHOTO_BUCKET = "wardrobe";
