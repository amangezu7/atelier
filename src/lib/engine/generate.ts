/**
 * Outfit generation: enumerate plausible combinations from owned items,
 * score them, and pick a diverse, high-ranking set.
 *
 * Two-stage search keeps it fast for large wardrobes:
 *   1. core = top × bottom × shoes  (trimmed to a budget)
 *   2. best cores get optional mid-layer / outerwear / belt variants
 */
import type { EngineWeights } from "@/lib/domain/models";
import { COLOR_BY_ID, SUBCATEGORY_BY_ID, type Slot, type StyleId } from "@/lib/domain/taxonomy";
import { explain, outfitWarmth, scoreOutfit, seasonFromTemperature, targetFormality, warmthNeeded } from "./score";
import type { EngineItem, GeneratedOutfit, Piece, ScoreResult, StyleContext } from "./types";

export const VIABLE_THRESHOLD = 75;

const meta = (i: EngineItem) => SUBCATEGORY_BY_ID[i.subcategory];
const isMid = (i: EngineItem) => meta(i)?.layer === "mid";
const BELTED = new Set(["jeans", "chinos", "dress-trousers", "linen-trousers", "cargo-pants"]);

export interface GenerateOptions {
  weights: EngineWeights;
  locked?: { itemId: string; slot: Slot }[];
  excludeItemIds?: string[];
  count?: number;
  /** user taste signals, used for ranking only (not the compatibility score) */
  favoriteColors?: string[];
  avoidColors?: string[];
  /** item ids worn recently → de-prioritised */
  recentItemIds?: Set<string>;
  /** budget for stage-1 combinations */
  coreBudget?: number;
}

/** How well an item matches a requested style. -1..1 */
export function styleAffinity(i: EngineItem, style: StyleId | null | undefined): number {
  if (!style) return 0;
  const sub = i.subcategory;
  const solid = i.pattern === "solid" || i.pattern === "textured";
  const neutral = COLOR_BY_ID[i.primaryColor]?.role !== "accent";
  switch (style) {
    case "minimal":
      return (solid ? 0.5 : -0.6) + (neutral ? 0.4 : -0.3);
    case "classic":
      return (meta(i)?.collared || ["loafers", "derbies", "chinos", "dress-trousers", "sweater", "blazer", "overcoat"].includes(sub) ? 0.7 : 0) + (i.pattern === "graphic" ? -0.7 : 0);
    case "smart":
      return i.formality >= 3 ? 0.6 : i.formality <= 1 ? -0.8 : -0.2;
    case "streetwear":
      return (["graphic-tee", "hoodie", "sweatshirt", "cargo-pants", "sneakers", "bomber", "t-shirt"].includes(sub) ? 0.7 : 0) + (i.fit === "relaxed" || i.fit === "oversized" ? 0.3 : 0) + (i.formality >= 4 ? -0.7 : 0);
    case "relaxed":
      return (i.fit === "relaxed" || i.fit === "oversized" ? 0.5 : 0) + (i.formality <= 2 ? 0.4 : i.formality >= 4 ? -0.6 : 0);
  }
}

function contextFit(i: EngineItem, ctx: StyleContext): number {
  let s = 0;
  const target = targetFormality(ctx);
  if (target) s -= Math.abs(i.formality - target);
  const season = ctx.season ?? (ctx.temperatureF != null ? seasonFromTemperature(ctx.temperatureF) : null);
  if (season && !i.seasons.includes(season)) s -= 1.5;
  if (ctx.occasion && i.occasions.includes(ctx.occasion)) s += 0.75;
  s += styleAffinity(i, ctx.style) * 0.8;
  return s;
}

/** Drop clearly unsuitable items, but never empty a slot. */
function prefilter(list: EngineItem[], ctx: StyleContext): EngineItem[] {
  const target = targetFormality(ctx);
  const season = ctx.season ?? (ctx.temperatureF != null ? seasonFromTemperature(ctx.temperatureF) : null);
  let out = list;
  if (target) {
    const f = out.filter((i) => Math.abs(i.formality - target) <= 2);
    if (f.length) out = f;
  }
  if (season) {
    const f = out.filter((i) => i.seasons.includes(season));
    if (f.length) out = f;
  }
  return out;
}

function trimToBudget(lists: EngineItem[][], ctx: StyleContext, budget: number): EngineItem[][] {
  const sorted = lists.map((l) => [...l].sort((a, b) => contextFit(b, ctx) - contextFit(a, ctx)));
  const product = () => sorted.reduce((p, l) => p * Math.max(1, l.length), 1);
  while (product() > budget) {
    // shrink the longest list
    let idx = 0;
    sorted.forEach((l, i) => {
      if (l.length > sorted[idx].length) idx = i;
    });
    if (sorted[idx].length <= 2) break;
    sorted[idx] = sorted[idx].slice(0, Math.ceil(sorted[idx].length * 0.8));
  }
  return sorted;
}

interface Combo {
  base: EngineItem;
  layer?: EngineItem;
  outer?: EngineItem;
  bottom: EngineItem;
  shoes: EngineItem;
  belt?: EngineItem;
  extras: EngineItem[]; // locked accessories
}

function comboPieces(c: Combo): Piece[] {
  const p: Piece[] = [
    { item: c.base, slot: "base" },
    { item: c.bottom, slot: "bottom" },
    { item: c.shoes, slot: "shoes" },
  ];
  if (c.layer) p.push({ item: c.layer, slot: "layer" });
  if (c.outer) p.push({ item: c.outer, slot: "outerwear" });
  if (c.belt) p.push({ item: c.belt, slot: "accessory" });
  for (const e of c.extras) p.push({ item: e, slot: "accessory" });
  return p;
}

const comboKey = (c: Combo) =>
  [c.outer?.id, c.layer?.id, c.base.id, c.bottom.id, c.shoes.id, c.belt?.id, ...c.extras.map((e) => e.id)].filter(Boolean).join("+");

function bestBelt(belts: EngineItem[], c: Combo): EngineItem | undefined {
  if (!BELTED.has(c.bottom.subcategory) || belts.length === 0) return undefined;
  const shoeTone = COLOR_BY_ID[c.shoes.primaryColor]?.family;
  const match = belts.find((b) => COLOR_BY_ID[b.primaryColor]?.family === shoeTone);
  if (match) return match;
  // only add a non-matching belt if shoes aren't leather (e.g. sneakers)
  if (!["leather", "suede"].includes(c.shoes.material)) return belts[0];
  return undefined;
}

interface Pools {
  bases: EngineItem[];
  layers: (EngineItem | undefined)[];
  outers: (EngineItem | undefined)[];
  bottoms: EngineItem[];
  shoes: EngineItem[];
  belts: EngineItem[];
  extras: EngineItem[];
  lockedLayer: boolean;
  lockedOuter: boolean;
}

function buildPools(items: EngineItem[], ctx: StyleContext, opts: GenerateOptions, lockedOverride?: { itemId: string; slot: Slot }[]): Pools {
  const exclude = new Set(opts.excludeItemIds ?? []);
  const byId = new Map(items.map((i) => [i.id, i]));
  const locked = new Map<Slot, EngineItem[]>();
  for (const l of lockedOverride ?? opts.locked ?? []) {
    const it = byId.get(l.itemId);
    if (it) locked.set(l.slot, [...(locked.get(l.slot) ?? []), it]);
  }
  const lockedIds = new Set([...locked.values()].flat().map((i) => i.id));
  const pool = items.filter((i) => !i.unavailable && !exclude.has(i.id) && !lockedIds.has(i.id));

  const tops = pool.filter((i) => i.category === "tops");
  const pick = (slot: Slot, list: EngineItem[]) => locked.get(slot) ?? prefilter(list, ctx);

  const lockedLayer = locked.has("layer");
  const lockedOuter = locked.has("outerwear");
  const lockedBase = locked.get("base");
  const bases = lockedBase ?? prefilter(tops.filter((t) => !isMid(t) || meta(t)?.standalone), ctx);
  const layerList = lockedLayer ? locked.get("layer")! : prefilter(tops.filter(isMid), ctx);
  const outerList = lockedOuter ? locked.get("outerwear")! : prefilter(pool.filter((i) => i.category === "outerwear"), ctx);

  return {
    bases,
    layers: lockedLayer ? layerList : [undefined, ...layerList],
    outers: lockedOuter ? outerList : [undefined, ...outerList],
    bottoms: pick("bottom", pool.filter((i) => i.category === "bottoms")),
    shoes: pick("shoes", pool.filter((i) => i.category === "shoes")),
    belts: locked.get("accessory")?.length ? [] : pool.filter((i) => i.subcategory === "belt"),
    extras: locked.get("accessory") ?? [],
    lockedLayer,
    lockedOuter,
  };
}

/** Stage 1 + 2 search. Returns scored combos, best first. */
function search(pools: Pools, ctx: StyleContext, opts: GenerateOptions, coreKeep = 120, cross = true): { combo: Combo; score: ScoreResult }[] {
  const { weights } = opts;
  if (!pools.bases.length || !pools.bottoms.length || !pools.shoes.length) return [];

  let bases = pools.bases;
  if (pools.lockedLayer) bases = bases.filter((b) => !isMid(b)); // a locked layer needs a real base
  const [B, Bo, S] = trimToBudget([bases, pools.bottoms, pools.shoes], ctx, opts.coreBudget ?? 6000);

  const firstLayer = pools.lockedLayer ? (pools.layers[0] as EngineItem) : undefined;
  const firstOuter = pools.lockedOuter ? (pools.outers[0] as EngineItem) : undefined;

  const cores: { combo: Combo; score: ScoreResult }[] = [];
  for (const base of B)
    for (const bottom of Bo)
      for (const shoes of S) {
        const combo: Combo = { base, bottom, shoes, layer: firstLayer, outer: firstOuter, extras: pools.extras };
        cores.push({ combo, score: scoreOutfit(comboPieces(combo), ctx, weights) });
      }
  cores.sort((a, b) => b.score.total - a.score.total);
  const top = cores.slice(0, coreKeep);

  const out: { combo: Combo; score: ScoreResult }[] = [];
  const seen = new Set<string>();
  const push = (combo: Combo) => {
    combo.belt = pools.extras.length ? undefined : bestBelt(pools.belts, combo);
    const k = comboKey(combo);
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ combo, score: scoreOutfit(comboPieces(combo), ctx, weights) });
  };

  const tempNeed = ctx.temperatureF != null ? warmthNeeded(ctx.temperatureF) : null;
  for (const { combo } of top) {
    const layerOpts = pools.lockedLayer ? [combo.layer] : isMid(combo.base) ? [undefined] : pools.layers;
    const outerOpts = pools.lockedOuter ? [combo.outer] : pools.outers;
    for (const layer of layerOpts)
      for (const outer of outerOpts) {
        const c: Combo = { ...combo, layer, outer };
        if (!cross && layer && outer && !pools.lockedLayer && !pools.lockedOuter) continue;
        // skip obviously pointless heavy layering in heat
        if (tempNeed != null && tempNeed <= 1.5 && (layer || outer) && !pools.lockedLayer && !pools.lockedOuter) continue;
        if (tempNeed != null && outfitWarmth(c) > tempNeed + 4) continue;
        push(c);
      }
  }
  out.sort((a, b) => b.score.total - a.score.total);
  return out;
}

function rankOf(combo: Combo, score: ScoreResult, ctx: StyleContext, opts: GenerateOptions): number {
  const items = comboPieces(combo).map((p) => p.item);
  let r = score.total;
  if (score.incomplete.length) r -= 30;
  for (const i of items) {
    r += styleAffinity(i, ctx.style) * 3;
    if (i.favorite) r += 1.5;
    if (opts.favoriteColors?.includes(i.primaryColor)) r += 1.5;
    if (opts.avoidColors?.includes(i.primaryColor)) r -= 6;
    if (opts.recentItemIds?.has(i.id)) r -= i.category === "shoes" || i.category === "accessories" ? 1 : 5;
  }
  if (ctx.temperatureF != null) {
    const deficit = warmthNeeded(ctx.temperatureF) - 1 - outfitWarmth(combo);
    if (deficit > 0) r -= 6 * deficit;
  }
  return r;
}

/** Generate a diverse set of recommended outfits. */
export function generateOutfits(items: EngineItem[], ctx: StyleContext, opts: GenerateOptions): GeneratedOutfit[] {
  const count = opts.count ?? 6;
  let results = search(buildPools(items, ctx, opts), ctx, opts);

  // A mid-layer locked as the "top" can also be tried as a layer over a base.
  const lockedBase = opts.locked?.find((l) => l.slot === "base");
  const lb = lockedBase && items.find((i) => i.id === lockedBase.itemId);
  if (lb && isMid(lb)) {
    const alt = (opts.locked ?? []).map((l) => (l === lockedBase ? { ...l, slot: "layer" as Slot } : l));
    results = [...results, ...search(buildPools(items, ctx, opts, alt), ctx, opts)];
  }

  const ranked = results
    .map((r) => ({ ...r, rank: rankOf(r.combo, r.score, ctx, opts) }))
    .sort((a, b) => b.rank - a.rank);

  // Greedy diversity: avoid repeating the same top/bottom pairing and overusing any one piece.
  const chosen: typeof ranked = [];
  const usage = new Map<string, number>();
  const pairs = new Set<string>();
  const lockedIds = new Set((opts.locked ?? []).map((l) => l.itemId));
  for (const r of ranked) {
    if (chosen.length >= count) break;
    const pair = `${r.combo.base.id}|${r.combo.bottom.id}`;
    if (pairs.has(pair)) continue;
    const core = [r.combo.base, r.combo.bottom, r.combo.layer].filter(Boolean) as EngineItem[];
    const limit = (i: EngineItem) => (i === r.combo.bottom ? 2 : 1);
    if (core.some((i) => !lockedIds.has(i.id) && (usage.get(i.id) ?? 0) >= limit(i))) continue;
    chosen.push(r);
    pairs.add(pair);
    for (const i of core) usage.set(i.id, (usage.get(i.id) ?? 0) + 1);
  }

  return chosen.map((r) => ({
    key: comboKey(r.combo),
    components: comboPieces(r.combo).map((p) => ({ itemId: p.item.id, slot: p.slot })),
    score: r.score,
    rank: Math.round(r.rank * 10) / 10,
    explanation: explain(r.score),
  }));
}

/**
 * Enumerate context-free viable outfits (score ≥ threshold).
 * Used for versatility stats and gap analysis. If `mustInclude` is given,
 * only combinations containing that item are produced.
 */
export function enumerateViable(
  items: EngineItem[],
  weights: EngineWeights,
  opts: { mustInclude?: EngineItem; threshold?: number; coreKeep?: number } = {},
): { itemIds: string[]; components: { itemId: string; slot: Slot }[]; score: number }[] {
  const threshold = opts.threshold ?? VIABLE_THRESHOLD;
  const all = opts.mustInclude ? [...items, opts.mustInclude] : items;
  let locked: { itemId: string; slot: Slot }[] = [];
  if (opts.mustInclude) {
    const m = opts.mustInclude;
    const slot: Slot =
      m.category === "bottoms" ? "bottom" : m.category === "shoes" ? "shoes" : m.category === "outerwear" ? "outerwear" : m.category === "accessories" ? "accessory" : isMid(m) && !meta(m)?.standalone ? "layer" : "base";
    locked = [{ itemId: m.id, slot }];
  }
  const genOpts: GenerateOptions = { weights, locked, coreBudget: 4000 };
  let results = search(buildPools(all, {}, genOpts, locked), {}, genOpts, opts.coreKeep ?? 400, false);
  if (opts.mustInclude && isMid(opts.mustInclude) && meta(opts.mustInclude)?.standalone) {
    const alt = [{ itemId: opts.mustInclude.id, slot: "layer" as Slot }];
    results = [...results, ...search(buildPools(all, {}, genOpts, alt), {}, genOpts, opts.coreKeep ?? 400, false)];
  }
  // Count distinct outfits, not every optional-layer permutation: an outfit is
  // its top/bottom/shoes (+ the layer, + the outerwear only if it's the item under test).
  const mid = opts.mustInclude?.id;
  const best = new Map<string, (typeof results)[number]>();
  for (const r of results) {
    if (r.score.total < threshold) continue;
    const c = r.combo;
    const key = [c.base.id, c.bottom.id, c.shoes.id, (!mid || c.layer?.id === mid ? c.layer?.id ?? "" : ""), c.outer && c.outer.id === mid ? c.outer.id : "", c.belt && c.belt.id === mid ? c.belt.id : ""].join("|");
    if (mid && !key.includes(mid)) continue;
    const prev = best.get(key);
    if (!prev || prev.score.total < r.score.total) best.set(key, r);
  }
  return [...best.values()].map((r) => {
    const pieces = comboPieces(r.combo);
    return { itemIds: pieces.map((p) => p.item.id), components: pieces.map((p) => ({ itemId: p.item.id, slot: p.slot })), score: r.score.total };
  });
}

/** Count of viable outfits each item participates in. */
export function versatility(items: EngineItem[], weights: EngineWeights): Map<string, number> {
  const counts = new Map<string, number>(items.map((i) => [i.id, 0]));
  for (const o of enumerateViable(items.filter((i) => !i.unavailable), weights, { coreKeep: 400 })) {
    for (const id of new Set(o.itemIds)) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

export function toPieces(components: { itemId: string; slot: Slot }[], byId: Map<string, EngineItem>): Piece[] {
  return components.flatMap((c) => {
    const item = byId.get(c.itemId);
    return item ? [{ item, slot: c.slot }] : [];
  });
}
