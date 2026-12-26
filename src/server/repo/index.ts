import { isSupabase } from "@/lib/supabase/config";
import { LocalJsonRepository } from "./local";
import type { WardrobeRepository } from "./types";

let local: LocalJsonRepository | null = null;

/**
 * Backend for this request.
 * - local (default): one shared JSON-file store.
 * - supabase: a repository bound to the signed-in user's Supabase client (RLS applies).
 */
export async function getRepo(): Promise<WardrobeRepository> {
  if (!isSupabase()) return (local ??= new LocalJsonRepository());
  const [{ supabaseServer }, { SupabaseRepository }] = await Promise.all([import("../supabase/server"), import("./supabase")]);
  return new SupabaseRepository(await supabaseServer());
}
