import type { Id } from "@/lib/domain/models";
import type { OutfitInput } from "@/lib/domain/validation";
import { toPieces } from "@/lib/engine/generate";
import { scoreOutfit } from "@/lib/engine/score";
import type { WardrobeRepository } from "./repo/types";
import { HttpError } from "./http";

/** Validate slot rules and compute the compatibility snapshot for an outfit. */
export async function scoreForSave(repo: WardrobeRepository, userId: Id, input: Pick<OutfitInput, "components" | "occasion" | "seasons">) {
  const items = await repo.listItems(userId);
  const byId = new Map(items.map((i) => [i.id, i]));
  const counts: Record<string, number> = {};
  for (const c of input.components) {
    if (!byId.has(c.itemId)) throw new HttpError(400, "Outfit references an item you don't own");
    counts[c.slot] = (counts[c.slot] ?? 0) + 1;
  }
  for (const s of ["base", "layer", "outerwear", "bottom", "shoes"]) if ((counts[s] ?? 0) > 1) throw new HttpError(400, `Only one item allowed in the ${s} slot`);
  if (new Set(input.components.map((c) => c.itemId)).size !== input.components.length) throw new HttpError(400, "An item can only appear once in an outfit");
  const prefs = await repo.getPreferences(userId);
  const s = scoreOutfit(toPieces(input.components, byId), { occasion: input.occasion, season: input.seasons?.length === 1 ? input.seasons[0] : null }, prefs.weights);
  return { compatibilityScore: s.total, scoreBreakdown: s.breakdown };
}
