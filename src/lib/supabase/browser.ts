"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL } from "./config";

let client: SupabaseClient | null = null;

/** Browser client — used only for sign-in / sign-up / sign-out. Data goes through the API routes. */
export function supabaseBrowser(): SupabaseClient {
  return (client ??= createBrowserClient(SUPABASE_URL, SUPABASE_KEY));
}
