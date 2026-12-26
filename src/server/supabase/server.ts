import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL, assertSupabaseConfig } from "@/lib/supabase/config";

/**
 * Per-request Supabase client acting as the signed-in user, so every query is
 * filtered by the row-level-security policies in supabase/schema.sql.
 */
export async function supabaseServer() {
  assertSupabaseConfig();
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Called from a context that can't set cookies; middleware refreshes the session instead.
        }
      },
    },
  });
}
