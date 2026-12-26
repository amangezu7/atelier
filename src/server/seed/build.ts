import { DEFAULT_WEIGHTS, type ClothingItem, type Database, type Outfit, type OutfitComponent } from "@/lib/domain/models";
import type { OccasionId } from "@/lib/domain/taxonomy";
import { toPieces } from "@/lib/engine/generate";
import { scoreOutfit } from "@/lib/engine/score";
import { SEED_ITEMS, SEED_OUTFITS } from "./seed-data";

/** Build a fresh database (or just the seed rows) for a user. */
export function buildSeed(userId: string, withUser: boolean): Database {
  const ts = new Date().toISOString();
  const items: ClothingItem[] = SEED_ITEMS.map((s) => ({
    ...s,
    userId,
    favorite: s.favorite ?? false,
    unavailable: false,
    wearCount: 0,
    purchasePrice: null,
    purchaseDate: null,
    attributeSource: "manual",
    createdAt: ts,
    updatedAt: ts,
  }));
  const byId = new Map(items.map((i) => [i.id, i]));
  const outfits: Outfit[] = [];
  const outfitComponents: OutfitComponent[] = [];
  for (const so of SEED_OUTFITS) {
    const score = scoreOutfit(toPieces(so.components, byId), { occasion: so.occasion as OccasionId }, DEFAULT_WEIGHTS);
    outfits.push({
      id: so.id,
      userId,
      name: so.name,
      occasion: so.occasion as OccasionId,
      seasons: so.seasons,
      rating: so.rating,
      favorite: so.favorite,
      compatibilityScore: score.total,
      scoreBreakdown: score.breakdown,
      notes: null,
      source: "sample",
      createdAt: ts,
      updatedAt: ts,
    });
    so.components.forEach((c, position) => outfitComponents.push({ id: `cmp_${so.id}_${position}`, outfitId: so.id, itemId: c.itemId, slot: c.slot, position }));
  }
  return {
    version: 1,
    users: withUser ? [{ id: userId, email: null, displayName: "Me", createdAt: ts }] : [],
    items,
    outfits,
    outfitComponents,
    wearEvents: [],
    wishlist: [],
    preferences: [],
  };
}
