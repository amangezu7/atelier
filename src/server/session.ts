import { isSupabase } from "@/lib/supabase/config";
import { LOCAL_USER_ID } from "./repo/local";
import { HttpError } from "./http";

/**
 * Resolve the current user.
 * - local backend: single user on this machine.
 * - supabase backend: the verified Supabase Auth user (401 if signed out).
 */
export async function currentUser(): Promise<{ id: string; email: string | null }> {
  if (!isSupabase()) return { id: LOCAL_USER_ID, email: null };
  const { supabaseServer } = await import("./supabase/server");
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.getUser(); // verifies the JWT with Supabase Auth
  if (error || !data.user) throw new HttpError(401, "Please sign in");
  return { id: data.user.id, email: data.user.email ?? null };
}

export async function requireUserId(): Promise<string> {
  return (await currentUser()).id;
}
