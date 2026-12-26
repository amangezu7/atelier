import type { ClothingItem, OutfitWithItems, StylingPreferences } from "@/lib/domain/models";
import { toPieces } from "@/lib/engine/generate";
import { scoreOutfit } from "@/lib/engine/score";
import type { EngineItem } from "@/lib/engine/types";
import { getRepo } from "./repo";
import { SupabaseRepository } from "./repo/supabase";
import { currentUser } from "./session";

/** Common per-request context for API routes. */
export async function ctx() {
  const user = await currentUser();
  const repo = await getRepo();
  // Supabase: first visit of a new account creates its profile and copies the sample wardrobe in.
  if (repo instanceof SupabaseRepository) await repo.ensureUser(user.id, user.email);
  return { userId: user.id, repo };
}

/** Items the engine may recommend from, honouring the placeholder preference. */
export function recommendable(items: ClothingItem[], prefs: StylingPreferences): EngineItem[] {
  return prefs.includePlaceholders ? items : items.filter((i) => i.source !== "placeholder");
}

/** Recompute an outfit's score with the user's current weights. */
export function rescore(o: OutfitWithItems, byId: Map<string, EngineItem>, prefs: StylingPreferences): OutfitWithItems {
  const pieces = toPieces(o.components, byId);
  if (!pieces.length) return { ...o, compatibilityScore: null, scoreBreakdown: null };
  const s = scoreOutfit(pieces, { occasion: o.occasion, season: o.seasons.length === 1 ? o.seasons[0] : null }, prefs.weights);
  return { ...o, compatibilityScore: s.total, scoreBreakdown: s.breakdown };
}

export function todayLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
