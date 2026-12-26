/**
 * Rule-based outfit scorer.
 *
 * Each dimension returns 0-100 plus human-readable notes. The final score is
 * a weighted average using the user's configurable weights (default
 * color 30 / fit 25 / formality 20 / material 15 / season 10).
 *
 * These are styling heuristics, not measurements: treat the number as an
 * opinionated estimate.
 */
import type { EngineWeights } from "@/lib/domain/models";
import {
  COLOR_BY_ID,
  MATERIAL_BY_ID,
  OCCASION_BY_ID,
  PATTERN_WEIGHT,
  SEASON_LABELS,
  SUBCATEGORY_BY_ID,
  type Fit,
  type Season,
} from "@/lib/domain/taxonomy";
import type { Dimension, EngineItem, OutfitScorer, Piece, ScoreNote, ScoreResult, StyleContext } from "./types";

const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));
const meta = (i: EngineItem) => SUBCATEGORY_BY_ID[i.subcategory];
const color = (id: string) => COLOR_BY_ID[id] ?? COLOR_BY_ID.grey;

interface Parts {
  base?: EngineItem;
  layer?: EngineItem;
  outer?: EngineItem;
  bottom?: EngineItem;
  shoes?: EngineItem;
  accessories: EngineItem[];
  /** everything except accessories */
  main: EngineItem[];
  /** the top that is actually seen over the torso (layer beats base) */
  visibleTop?: EngineItem;
}

function split(pieces: Piece[]): Parts {
  const p: Parts = { accessories: [], main: [] };
  for (const { item, slot } of pieces) {
    if (slot === "accessory") p.accessories.push(item);
    else {
      p.main.push(item);
      if (slot === "base") p.base = item;
      if (slot === "layer") p.layer = item;
      if (slot === "outerwear") p.outer = item;
      if (slot === "bottom") p.bottom = item;
      if (slot === "shoes") p.shoes = item;
    }
  }
  p.visibleTop = p.layer ?? p.base;
  return p;
}

type Acc = { score: number; notes: ScoreNote[] };
const note = (acc: Acc, dimension: Dimension, impact: number, text: string) => {
  acc.score += impact;
  acc.notes.push({ dimension, impact, text });
};

// ---------------------------------------------------------------- Color (30%)

function hueDistance(a: number, b: number) {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

const leatherTone = (id: string) => {
  const f = color(id).family;
  if (f === "black" || id === "charcoal") return "black";
  if (f === "brown") return "brown";
  return "other";
};

function neutralPhrase(p: Parts): string {
  const t = p.visibleTop && color(p.visibleTop.primaryColor);
  const b = p.bottom && color(p.bottom.primaryColor);
  if (t && b && t.id !== b.id) return `${t.label} with ${b.label.toLowerCase()} — a quiet neutral pairing`;
  return "All-neutral palette that is hard to get wrong";
}

function scoreColor(p: Parts): Acc {
  const acc: Acc = { score: 64, notes: [] };
  const main = p.main;
  if (main.length === 0) return acc;
  const cols = main.map((i) => color(i.primaryColor));
  const families = new Set(cols.map((c) => c.family));
  const accents = [...new Map(cols.filter((c) => c.role === "accent").map((c) => [c.family, c])).values()];

  if (accents.length === 0) {
    if (families.size === 1 && main.length >= 2) note(acc, "color", 18, `Tonal ${cols[0].label.toLowerCase()} palette — a deliberate monochrome look`);
    else note(acc, "color", 13, neutralPhrase(p));
  } else if (accents.length === 1) {
    note(acc, "color", 16, `${accents[0].label} adds a single accent against neutrals`);
  } else if (accents.length === 2) {
    const d = hueDistance(accents[0].h, accents[1].h);
    if (d <= 45) note(acc, "color", 4, `${accents[0].label} and ${accents[1].label.toLowerCase()} are analogous colors`);
    else if (d >= 150) note(acc, "color", 2, `${accents[0].label} and ${accents[1].label.toLowerCase()} are complementary — bold but coherent`);
    else note(acc, "color", -14, `${accents[0].label} and ${accents[1].label.toLowerCase()} compete for attention`);
  } else {
    note(acc, "color", -26, "Three or more accent colors — the eye has nowhere to rest");
  }

  // Value contrast between the visible top and trousers
  if (p.visibleTop && p.bottom) {
    const t = color(p.visibleTop.primaryColor);
    const b = color(p.bottom.primaryColor);
    const d = Math.abs(t.l - b.l);
    if (d >= 30) note(acc, "color", 8, `Clear light/dark contrast between ${t.label.toLowerCase()} and ${b.label.toLowerCase()}`);
    else if (d >= 15) note(acc, "color", 4, "Moderate contrast between top and trousers");
    else if (t.family === b.family) note(acc, "color", 3, "Top and trousers share a tone for a tonal column");
    else note(acc, "color", -8, `${t.label} top and ${b.label.toLowerCase()} trousers are close in depth but different in hue`);
  }

  // Outer layer contrast with what's underneath
  if (p.outer && p.visibleTop) {
    const d = Math.abs(color(p.outer.primaryColor).l - color(p.visibleTop.primaryColor).l);
    if (d >= 20) note(acc, "color", 3, "Outer layer stands apart from the top underneath");
  }

  // Leather matching
  const belt = p.accessories.find((a) => a.subcategory === "belt");
  if (belt && p.shoes && ["leather", "suede"].includes(p.shoes.material)) {
    const bt = leatherTone(belt.primaryColor);
    const st = leatherTone(p.shoes.primaryColor);
    if (bt !== "other" && st !== "other") {
      if (bt === st) note(acc, "color", 4, "Belt matches the shoes");
      else note(acc, "color", -10, "Belt and shoes mix black and brown leather");
    }
  }

  // Pattern load
  const patternLoad = main.reduce((s, i) => s + (PATTERN_WEIGHT[i.pattern] ?? 0), 0);
  if (patternLoad >= 2) note(acc, "color", -12, "Too many patterns competing");
  else if (patternLoad >= 1.5) note(acc, "color", -5, "Busy mix of patterns");
  else if (patternLoad >= 0.9 && main.length >= 3) note(acc, "color", 2, "One statement pattern, the rest kept quiet");

  acc.score = clamp(acc.score);
  return acc;
}

// ---------------------------------------------------------------- Fit (25%)

const SILHOUETTE: Record<Fit, Record<Fit, number>> = {
  slim: { slim: 86, regular: 88, relaxed: 76, oversized: 58 },
  regular: { slim: 90, regular: 88, relaxed: 80, oversized: 62 },
  relaxed: { slim: 90, regular: 85, relaxed: 72, oversized: 58 },
  oversized: { slim: 93, regular: 82, relaxed: 68, oversized: 48 },
};

/** shoe subcategory → bottom subcategory compatibility (0-100) */
const SHOE_BOTTOM: Record<string, Record<string, number>> = {
  derbies: { "dress-trousers": 96, chinos: 84, jeans: 66, "linen-trousers": 70, "cargo-pants": 25, joggers: 15, shorts: 10 },
  loafers: { "dress-trousers": 90, chinos: 96, jeans: 82, "linen-trousers": 96, shorts: 82, "cargo-pants": 45, joggers: 35 },
  sneakers: { jeans: 95, chinos: 88, joggers: 90, shorts: 92, "cargo-pants": 92, "linen-trousers": 80, "dress-trousers": 58 },
  "running-shoes": { joggers: 95, shorts: 90, jeans: 52, "cargo-pants": 70, chinos: 38, "linen-trousers": 30, "dress-trousers": 8 },
  "chelsea-boots": { jeans: 96, chinos: 86, "dress-trousers": 82, "cargo-pants": 70, "linen-trousers": 50, joggers: 35, shorts: 8 },
  boots: { jeans: 95, "cargo-pants": 92, chinos: 74, "dress-trousers": 40, "linen-trousers": 35, joggers: 40, shorts: 15 },
  sandals: { shorts: 95, "linen-trousers": 82, chinos: 45, jeans: 40, joggers: 55, "cargo-pants": 50, "dress-trousers": 5 },
};

/** layer subcategory → base subcategory */
const LAYER_BASE: Record<string, Record<string, number>> = {
  sweater: { "dress-shirt": 94, "casual-shirt": 94, "t-shirt": 86, polo: 78, henley: 70, "short-sleeve-shirt": 60, "camp-shirt": 45, "graphic-tee": 55, "knit-polo": 55 },
  "quarter-zip": { "dress-shirt": 90, "casual-shirt": 90, "t-shirt": 88, polo: 72, henley: 70, "short-sleeve-shirt": 62, "graphic-tee": 60, "camp-shirt": 45, "knit-polo": 50 },
  cardigan: { "t-shirt": 90, "dress-shirt": 88, "casual-shirt": 90, henley: 82, polo: 80, "knit-polo": 70, "camp-shirt": 65, "graphic-tee": 70 },
  hoodie: { "t-shirt": 90, "graphic-tee": 86, henley: 74, "casual-shirt": 60, polo: 50, "dress-shirt": 42, "short-sleeve-shirt": 50, "camp-shirt": 45, "knit-polo": 40 },
  sweatshirt: { "t-shirt": 88, "graphic-tee": 80, "casual-shirt": 78, "dress-shirt": 66, henley: 70, polo: 62, "short-sleeve-shirt": 55, "camp-shirt": 45, "knit-polo": 45 },
  overshirt: { "t-shirt": 94, "graphic-tee": 86, henley: 92, polo: 70, "knit-polo": 70, "casual-shirt": 55, "dress-shirt": 45, "camp-shirt": 50, "short-sleeve-shirt": 50 },
};

/** outerwear subcategory → visible top subcategory */
const OUTER_TOP: Record<string, Record<string, number>> = {
  blazer: { "dress-shirt": 96, "casual-shirt": 92, "knit-polo": 90, sweater: 90, polo: 82, "t-shirt": 82, "quarter-zip": 78, henley: 72, "short-sleeve-shirt": 70, "camp-shirt": 60, hoodie: 45, sweatshirt: 55, "graphic-tee": 50 },
  "suit-jacket": { "dress-shirt": 98, "knit-polo": 82, sweater: 80, "casual-shirt": 80, polo: 65, "t-shirt": 62, hoodie: 20, "graphic-tee": 25, sweatshirt: 30 },
  overcoat: { sweater: 95, "dress-shirt": 92, "quarter-zip": 92, "casual-shirt": 88, hoodie: 75, "t-shirt": 78, henley: 82, sweatshirt: 80, polo: 70, "knit-polo": 78 },
  puffer: { hoodie: 92, sweatshirt: 90, sweater: 88, "quarter-zip": 86, henley: 82, "t-shirt": 80, "graphic-tee": 80, "dress-shirt": 50 },
  "leather-jacket": { "t-shirt": 95, "graphic-tee": 90, henley: 90, hoodie: 84, "knit-polo": 85, sweater: 85, polo: 72, "dress-shirt": 72, "casual-shirt": 82 },
  "denim-jacket": { "t-shirt": 94, "graphic-tee": 90, hoodie: 90, henley: 90, sweatshirt: 85, "casual-shirt": 75, polo: 70, "dress-shirt": 55 },
  bomber: { "t-shirt": 94, "graphic-tee": 90, hoodie: 88, sweatshirt: 88, henley: 85, polo: 75, "knit-polo": 72, "dress-shirt": 60 },
  "chore-coat": { "t-shirt": 92, henley: 94, sweater: 88, "casual-shirt": 88, hoodie: 82, "graphic-tee": 82, polo: 72, "dress-shirt": 62 },
  "rain-jacket": { hoodie: 88, "t-shirt": 85, sweater: 82, "quarter-zip": 84, "graphic-tee": 82, "dress-shirt": 55 },
};

function scoreFit(p: Parts, ctx: StyleContext): Acc {
  const acc: Acc = { score: 0, notes: [] };
  const parts: { w: number; s: number }[] = [];
  const top = p.visibleTop;

  if (top && p.bottom) {
    let s = SILHOUETTE[top.fit][p.bottom.fit];
    const t = top.fit, b = p.bottom.fit;
    if (t === "oversized" && b === "slim") acc.notes.push({ dimension: "fit", impact: 6, text: "Oversized top balanced by a slim leg" });
    else if (t === "slim" && b === "slim") acc.notes.push({ dimension: "fit", impact: 4, text: "Clean, streamlined silhouette" });
    else if ((t === "relaxed" || t === "regular") && b === "slim") acc.notes.push({ dimension: "fit", impact: 5, text: "Easy top over a tapered leg keeps proportions balanced" });
    else if (t === "oversized" && b === "oversized") acc.notes.push({ dimension: "fit", impact: -10, text: "Volume on volume swamps the frame" });
    else if (t !== "slim" && t !== "regular" && b === "relaxed") {
      if (ctx.style === "streetwear" || ctx.style === "relaxed") {
        s += 14;
        acc.notes.push({ dimension: "fit", impact: 4, text: "Relaxed proportions throughout suit the laid-back brief" });
      } else acc.notes.push({ dimension: "fit", impact: -5, text: "Relaxed top and relaxed trousers can read sloppy" });
    } else if (t === "slim" && (b === "oversized" || b === "relaxed")) acc.notes.push({ dimension: "fit", impact: 2, text: "Fitted top grounded by a fuller trouser" });
    parts.push({ w: 0.45, s });
  }

  if (p.shoes && p.bottom) {
    const s = SHOE_BOTTOM[p.shoes.subcategory]?.[p.bottom.subcategory] ?? 72;
    const shoe = meta(p.shoes)?.label.toLowerCase() ?? "shoes";
    const bottom = meta(p.bottom)?.label.toLowerCase() ?? "trousers";
    if (s >= 90) acc.notes.push({ dimension: "fit", impact: 5, text: `${cap(shoe)} are a natural partner for ${bottom}` });
    else if (s < 50) acc.notes.push({ dimension: "fit", impact: -8, text: `${cap(shoe)} clash with ${bottom}` });
    parts.push({ w: 0.35, s });
  }

  if (p.layer && p.base) {
    let s = LAYER_BASE[p.layer.subcategory]?.[p.base.subcategory] ?? 70;
    if (meta(p.base)?.layer === "mid") {
      s = 35;
      acc.notes.push({ dimension: "fit", impact: -10, text: "Two mid-layers stacked is bulky" });
    } else if (p.base.fit === "oversized" && p.layer.fit !== "oversized") {
      s -= 18;
      acc.notes.push({ dimension: "fit", impact: -6, text: "Oversized base won't sit cleanly under the layer" });
    } else if (s >= 88) {
      acc.notes.push({ dimension: "fit", impact: 5, text: `${cap(meta(p.base)?.label ?? "Top")} layers neatly under the ${meta(p.layer)?.label.toLowerCase()}` });
    }
    parts.push({ w: 0.2, s });
  }

  if (p.outer && top) {
    const s = OUTER_TOP[p.outer.subcategory]?.[top.subcategory] ?? 72;
    if (s >= 90) acc.notes.push({ dimension: "fit", impact: 4, text: `${cap(meta(p.outer)?.label ?? "Jacket")} sits well over the ${meta(top)?.label.toLowerCase()}` });
    else if (s < 55) acc.notes.push({ dimension: "fit", impact: -8, text: `${cap(meta(p.outer)?.label ?? "Jacket")} over a ${meta(top)?.label.toLowerCase()} is an awkward pairing` });
    parts.push({ w: 0.2, s });
  }

  if (parts.length === 0) acc.score = 70;
  else {
    const w = parts.reduce((a, b) => a + b.w, 0);
    acc.score = parts.reduce((a, b) => a + b.s * b.w, 0) / w;
  }
  acc.score = clamp(acc.score);
  return acc;
}

// ---------------------------------------------------------------- Formality (20%)

export function targetFormality(ctx: StyleContext): number | null {
  if (ctx.targetFormality) return ctx.targetFormality;
  if (ctx.occasion) return OCCASION_BY_ID[ctx.occasion]?.formality ?? null;
  return null;
}

function scoreFormality(p: Parts, ctx: StyleContext): Acc {
  const acc: Acc = { score: 100, notes: [] };
  const items = p.main;
  if (items.length === 0) return { score: 70, notes: [] };
  const f = items.map((i) => i.formality);
  const max = Math.max(...f), min = Math.min(...f);
  const spread = max - min;
  if (spread >= 3) {
    const hi = items.find((i) => i.formality === max)!;
    const lo = items.find((i) => i.formality === min)!;
    note(acc, "formality", -20 * (spread - 1), `${hi.name} is much dressier than ${lo.name.toLowerCase()}`);
  } else if (spread === 2) note(acc, "formality", -12, "Slight mismatch in dressiness between pieces");
  else if (items.length >= 3) acc.notes.push({ dimension: "formality", impact: 5, text: "Every piece sits at the same level of dressiness" });

  const target = targetFormality(ctx);
  if (target) {
    const avg = f.reduce((a, b) => a + b, 0) / f.length;
    const dist = Math.abs(avg - target);
    acc.score -= dist * 30;
    const label = ctx.occasion ? OCCASION_BY_ID[ctx.occasion]?.label.toLowerCase() : "the target";
    if (dist <= 0.5) acc.notes.push({ dimension: "formality", impact: 6, text: `Pitched right for ${label}` });
    else if (avg < target) acc.notes.push({ dimension: "formality", impact: -6, text: `A little casual for ${label}` });
    else acc.notes.push({ dimension: "formality", impact: -6, text: `A little dressy for ${label}` });
    if (target >= 4) {
      const top = p.visibleTop;
      if (top && !meta(top)?.collared && !p.outer) note(acc, "formality", -15, `Business settings call for a collared shirt or a jacket`);
      if (p.shoes && p.shoes.formality < 4) note(acc, "formality", -12, `${p.shoes.name} are too casual for ${label}`);
    }
    for (const i of items) {
      if (Math.abs(i.formality - target) >= 1.5) {
        acc.score -= 10;
        acc.notes.push({ dimension: "formality", impact: -10, text: `${i.name} is ${i.formality < target ? "too casual" : "too formal"} for ${label}` });
      }
    }
  }
  acc.score = clamp(acc.score);
  return acc;
}

// ---------------------------------------------------------------- Material (15%)

function scoreMaterial(p: Parts): Acc {
  const acc: Acc = { score: 70, notes: [] };
  const clothes = p.main.filter((i) => i !== p.shoes);
  if (clothes.length === 0) return acc;
  const mats = clothes.map((i) => MATERIAL_BY_ID[i.material] ?? MATERIAL_BY_ID.other);
  const hasLinen = clothes.some((i) => i.material === "linen");
  const heavy = clothes.filter((i) => ["wool", "flannel", "fleece", "corduroy", "cashmere"].includes(i.material));
  if (hasLinen && heavy.length) note(acc, "material", -18, `Linen with ${MATERIAL_BY_ID[heavy[0].material].label.toLowerCase()} mixes summer and winter weights`);

  const fleeceTop = clothes.find((i) => i.material === "fleece");
  if (fleeceTop && p.bottom?.subcategory === "dress-trousers") note(acc, "material", -12, "Sweatshirt fleece fights tailored trousers");

  const denim = clothes.filter((i) => i.material === "denim").length;
  if (denim >= 2) note(acc, "material", -10, "Double denim only works with clearly different washes");

  const technical = clothes.some((i) => i.material === "technical" || i.material === "nylon");
  if (technical && clothes.some((i) => i.formality >= 4)) note(acc, "material", -10, "Technical fabric undercuts tailored pieces");

  const textures = new Set([...mats.map((m) => m.texture), ...(p.shoes ? [MATERIAL_BY_ID[p.shoes.material]?.texture ?? "other"] : [])]);
  if (textures.size >= 3) note(acc, "material", 9, "Varied textures add depth");
  else if (textures.size === 1 && clothes.length >= 2) note(acc, "material", -4, "Same surface texture throughout looks flat");

  if (p.shoes && ["leather", "suede"].includes(p.shoes.material) && p.bottom && ["wool", "twill", "linen"].includes(p.bottom.material)) {
    note(acc, "material", 5, `${MATERIAL_BY_ID[p.shoes.material].label} shoes suit ${MATERIAL_BY_ID[p.bottom.material].label.toLowerCase()}`);
  }
  if (clothes.some((i) => ["textured-knit", "waffle", "merino", "cashmere"].includes(i.material)) && p.bottom && ["denim", "twill", "wool"].includes(p.bottom.material)) {
    note(acc, "material", 4, "Knit top against a woven trouser is a classic texture pairing");
  }
  acc.score = clamp(acc.score);
  return acc;
}

// ---------------------------------------------------------------- Season (10%)

export function seasonFromTemperature(tempF: number, month = new Date().getMonth()): Season {
  if (tempF >= 75) return "summer";
  if (tempF <= 45) return "winter";
  return month >= 1 && month <= 6 ? "spring" : "autumn";
}

/** Rough warmth units needed for a temperature. */
export function warmthNeeded(tempF: number): number {
  if (tempF >= 80) return 1;
  if (tempF >= 68) return 1.5;
  if (tempF >= 58) return 2.5;
  if (tempF >= 48) return 4;
  if (tempF >= 35) return 6;
  return 8;
}
const SEASON_WARMTH: Record<Season, number> = { summer: 1, spring: 2.5, autumn: 4, winter: 6 };

export function outfitWarmth(p: { base?: EngineItem; layer?: EngineItem; outer?: EngineItem }) {
  return [p.base, p.layer, p.outer].reduce((s, i) => s + (i ? meta(i)?.warmth ?? 1 : 0), 0);
}

function scoreSeason(p: Parts, ctx: StyleContext): Acc {
  const acc: Acc = { score: 0, notes: [] };
  const items = p.main;
  if (items.length === 0) return { score: 70, notes: [] };
  const season = ctx.season ?? (ctx.temperatureF != null ? seasonFromTemperature(ctx.temperatureF) : null);

  if (season) {
    const fits = items.filter((i) => i.seasons.includes(season));
    const frac = fits.length / items.length;
    acc.score = 40 + 60 * frac;
    if (frac === 1) acc.notes.push({ dimension: "season", impact: 5, text: `Every piece suits ${SEASON_LABELS[season].toLowerCase()}` });
    else {
      const off = items.filter((i) => !i.seasons.includes(season));
      acc.notes.push({ dimension: "season", impact: -5, text: `${off.map((i) => i.name).slice(0, 2).join(" and ")} ${off.length > 1 ? "aren't" : "isn't"} tagged for ${SEASON_LABELS[season].toLowerCase()}` });
    }
    const need = ctx.temperatureF != null ? warmthNeeded(ctx.temperatureF) : SEASON_WARMTH[season];
    const have = outfitWarmth(p);
    const where = ctx.temperatureF != null ? `${Math.round(ctx.temperatureF)}°F` : SEASON_LABELS[season].toLowerCase();
    if (have < need - 1) note(acc, "season", -12 * (need - 1 - have), `Too light for ${where} — add a layer`);
    else if (have > need + 2.5) note(acc, "season", -8 * (have - need - 2.5), `Likely too warm for ${where}`);
    if (p.bottom?.subcategory === "shorts" && need >= 4) note(acc, "season", -25, `Shorts are too cold for ${where}`);
  } else {
    let common = new Set(items[0].seasons);
    for (const i of items.slice(1)) common = new Set(i.seasons.filter((s) => common.has(s)));
    if (common.size > 0) {
      acc.score = 80 + 5 * common.size;
      acc.notes.push({ dimension: "season", impact: 3, text: `Works in ${[...common].map((s) => SEASON_LABELS[s].toLowerCase()).join(", ")}` });
    } else {
      acc.score = 55;
      acc.notes.push({ dimension: "season", impact: -6, text: "Pieces belong to different seasons" });
    }
  }
  acc.score = clamp(acc.score);
  return acc;
}

// ---------------------------------------------------------------- Total

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function scoreOutfit(pieces: Piece[], ctx: StyleContext, weights: EngineWeights): ScoreResult {
  const p = split(pieces);
  const dims = {
    color: scoreColor(p),
    fit: scoreFit(p, ctx),
    formality: scoreFormality(p, ctx),
    material: scoreMaterial(p),
    season: scoreSeason(p, ctx),
  };
  const wsum = weights.color + weights.fit + weights.formality + weights.material + weights.season || 1;
  const total =
    (dims.color.score * weights.color +
      dims.fit.score * weights.fit +
      dims.formality.score * weights.formality +
      dims.material.score * weights.material +
      dims.season.score * weights.season) /
    wsum;
  const incomplete: string[] = [];
  if (!p.base && !p.layer) incomplete.push("top");
  if (!p.bottom) incomplete.push("bottoms");
  if (!p.shoes) incomplete.push("shoes");
  return {
    total: Math.round(total),
    breakdown: {
      color: Math.round(dims.color.score),
      fit: Math.round(dims.fit.score),
      formality: Math.round(dims.formality.score),
      material: Math.round(dims.material.score),
      season: Math.round(dims.season.score),
    },
    notes: Object.values(dims).flatMap((d) => d.notes),
    incomplete,
  };
}

/** Short "why this works" text built from the strongest notes. */
export function explain(result: ScoreResult): string {
  const pos = result.notes.filter((n) => n.impact > 0).sort((a, b) => b.impact - a.impact);
  const neg = result.notes.filter((n) => n.impact < 0).sort((a, b) => a.impact - b.impact);
  const seen = new Set<string>();
  const picks: string[] = [];
  for (const n of pos) {
    if (seen.has(n.dimension)) continue;
    seen.add(n.dimension);
    picks.push(n.text);
    if (picks.length === 3) break;
  }
  let out = picks.length ? picks.join(". ") + "." : "A workable combination.";
  if (neg[0] && neg[0].impact <= -8) out += ` Watch out: ${neg[0].text.charAt(0).toLowerCase()}${neg[0].text.slice(1)}.`;
  return out;
}

export const ruleBasedScorer: OutfitScorer = {
  kind: "rule-based",
  score: scoreOutfit,
};
