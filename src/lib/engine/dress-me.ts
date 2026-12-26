/**
 * Dress Me: 3–5 complete outfits for today.
 * Blends highly-rated saved outfits with freshly generated ones, skipping
 * unavailable clothing and de-prioritising things worn recently.
 */
import type { ClothingItem, OutfitWithItems, StylingPreferences, WearEvent } from "@/lib/domain/models";
import { defaultSlot, type Slot } from "@/lib/domain/taxonomy";
import { generateOutfits, toPieces } from "./generate";
import { explain, scoreOutfit } from "./score";
import type { EngineItem, ScoreResult, StyleContext } from "./types";

export interface DressMeSuggestion {
  kind: "saved" | "generated";
  outfitId: string | null;
  name: string;
  components: { itemId: string; slot: Slot }[];
  score: ScoreResult;
  explanation: string;
  rank: number;
  lastWorn: string | null;
}

const setKey = (c: { itemId: string }[]) => c.map((x) => x.itemId).sort().join("+");

export function dressMe(
  items: ClothingItem[],
  outfits: OutfitWithItems[],
  wear: WearEvent[],
  ctx: StyleContext & { preferredItemId?: string | null },
  prefs: StylingPreferences,
  today = new Date(),
): DressMeSuggestion[] {
  const byId = new Map<string, EngineItem>(items.map((i) => [i.id, i]));
  const windowStart = new Date(today);
  windowStart.setDate(windowStart.getDate() - prefs.repeatWindowDays);
  const startStr = windowStart.toISOString().slice(0, 10);
  const recent = wear.filter((w) => w.wornOn >= startStr);
  const recentItemIds = new Set(recent.flatMap((w) => w.itemIds));
  const recentOutfitIds = new Set(recent.map((w) => w.outfitId).filter(Boolean) as string[]);
  const lastWornOutfit = new Map<string, string>();
  for (const w of wear) if (w.outfitId && (lastWornOutfit.get(w.outfitId) ?? "") < w.wornOn) lastWornOutfit.set(w.outfitId, w.wornOn);

  const suggestions: DressMeSuggestion[] = [];

  // Saved outfits
  for (const o of outfits) {
    const comps = o.components.map((c) => ({ itemId: c.itemId, slot: c.slot }));
    const pieces = toPieces(comps, byId);
    if (pieces.length !== comps.length || pieces.some((p) => p.item.unavailable)) continue;
    if (!prefs.includePlaceholders && pieces.some((p) => p.item.source === "placeholder")) continue;
    if (ctx.preferredItemId && !comps.some((c) => c.itemId === ctx.preferredItemId)) continue;
    const score = scoreOutfit(pieces, ctx, prefs.weights);
    if (score.incomplete.length) continue;
    let rank = score.total + o.rating * 3 + (o.favorite ? 3 : 0);
    if (ctx.occasion && o.occasion === ctx.occasion) rank += 4;
    if (recentOutfitIds.has(o.id)) rank -= 18;
    for (const p of pieces) if (recentItemIds.has(p.item.id) && p.slot !== "shoes" && p.slot !== "accessory") rank -= 4;
    if (prefs.avoidColors.length) for (const p of pieces) if (prefs.avoidColors.includes(p.item.primaryColor)) rank -= 6;
    suggestions.push({ kind: "saved", outfitId: o.id, name: o.name, components: comps, score, explanation: explain(score), rank, lastWorn: lastWornOutfit.get(o.id) ?? null });
  }

  // Generated outfits
  const pool = prefs.includePlaceholders ? items : items.filter((i) => i.source !== "placeholder");
  const preferred = ctx.preferredItemId ? byId.get(ctx.preferredItemId) : undefined;
  const generated = generateOutfits(pool, ctx, {
    weights: prefs.weights,
    count: 8,
    locked: preferred ? [{ itemId: preferred.id, slot: defaultSlot(preferred.category, preferred.subcategory) }] : [],
    favoriteColors: prefs.favoriteColors,
    avoidColors: prefs.avoidColors,
    recentItemIds,
  });
  for (const g of generated) {
    if (g.score.incomplete.length) continue;
    suggestions.push({ kind: "generated", outfitId: null, name: "", components: g.components, score: g.score, explanation: g.explanation, rank: g.rank, lastWorn: null });
  }

  // De-duplicate by item set (prefer the saved version) and pick the best.
  suggestions.sort((a, b) => b.rank - a.rank || (a.kind === "saved" ? -1 : 1));
  const seen = new Set<string>();
  const out: DressMeSuggestion[] = [];
  const topUse = new Map<string, number>();
  // Mix: at most 3 saved outfits (only ones that genuinely fit today), the rest fresh combinations.
  const MAX_SAVED = 3;
  const take = (s: DressMeSuggestion) => {
    const k = setKey(s.components);
    if (seen.has(k)) return false;
    const top = s.components.find((c) => c.slot === "base")?.itemId ?? "";
    if (!preferred && (topUse.get(top) ?? 0) >= 1) return false; // vary the top
    seen.add(k);
    topUse.set(top, (topUse.get(top) ?? 0) + 1);
    out.push(s);
    return true;
  };
  const saved = suggestions.filter((s) => s.kind === "saved" && s.score.total >= 72 && !s.score.notes.some((n) => n.dimension === "formality" && n.impact <= -10));
  const fresh = suggestions.filter((s) => s.kind === "generated");
  for (const s of saved) if (out.filter((o) => o.kind === "saved").length < MAX_SAVED) take(s);
  for (const s of fresh) if (out.length < 5) take(s);
  // Small or constrained wardrobe: allow a repeated top rather than return fewer than 3.
  if (out.length < 3) {
    topUse.clear();
    for (const s of [...fresh, ...saved]) {
      if (out.length >= 3) break;
      const k = setKey(s.components);
      if (!seen.has(k)) {
        seen.add(k);
        out.push(s);
      }
    }
  }
  return out.sort((a, b) => b.rank - a.rank);
}
