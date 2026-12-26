/**
 * Wardrobe gap analysis (rule-based).
 *
 * For each candidate from a catalog of versatile menswear staples that the
 * user does not already own, we add it as a *virtual* item and count how many
 * new viable outfits it unlocks with what they own. Prices are rough retail
 * ranges baked into the catalog — estimates, not quotes.
 */
import type { EngineWeights, StylingPreferences } from "@/lib/domain/models";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  COLOR_BY_ID,
  OCCASIONS,
  SEASONS,
  SEASON_LABELS,
  SUBCATEGORY_BY_ID,
  type Category,
  type Fit,
  type OccasionId,
  type Season,
  type Slot,
} from "@/lib/domain/taxonomy";
import { enumerateViable, generateOutfits, styleAffinity, versatility, VIABLE_THRESHOLD } from "./generate";
import type { EngineItem } from "./types";

export interface Candidate {
  key: string;
  title: string;
  category: Category;
  subcategory: string;
  color: string;
  fit: Fit;
  material: string;
  pattern: string;
  formality: number;
  seasons: Season[];
  occasions: OccasionId[];
  priceLow: number;
  priceHigh: number;
}

const all4: Season[] = ["spring", "summer", "autumn", "winter"];
const cand = (c: Candidate) => c;

export const CANDIDATES: Candidate[] = [
  cand({ key: "jeans-indigo", title: "Dark indigo slim jeans", category: "bottoms", subcategory: "jeans", color: "indigo", fit: "slim", material: "denim", pattern: "solid", formality: 2, seasons: ["spring", "autumn", "winter"], occasions: ["everyday-casual", "smart-casual", "date-night", "streetwear"], priceLow: 50, priceHigh: 150 }),
  cand({ key: "jeans-black", title: "Black slim jeans", category: "bottoms", subcategory: "jeans", color: "black", fit: "slim", material: "denim", pattern: "solid", formality: 2, seasons: ["spring", "autumn", "winter"], occasions: ["everyday-casual", "streetwear", "date-night"], priceLow: 50, priceHigh: 140 }),
  cand({ key: "chinos-khaki", title: "Khaki chinos", category: "bottoms", subcategory: "chinos", color: "khaki", fit: "regular", material: "twill", pattern: "solid", formality: 3, seasons: ["spring", "summer", "autumn"], occasions: ["business-casual", "smart-casual", "everyday-casual"], priceLow: 40, priceHigh: 110 }),
  cand({ key: "chinos-navy", title: "Navy chinos", category: "bottoms", subcategory: "chinos", color: "navy", fit: "slim", material: "twill", pattern: "solid", formality: 3, seasons: ["spring", "summer", "autumn"], occasions: ["business-casual", "smart-casual", "date-night"], priceLow: 40, priceHigh: 110 }),
  cand({ key: "chinos-olive", title: "Olive chinos", category: "bottoms", subcategory: "chinos", color: "olive", fit: "regular", material: "twill", pattern: "solid", formality: 3, seasons: ["spring", "autumn"], occasions: ["smart-casual", "everyday-casual"], priceLow: 40, priceHigh: 110 }),
  cand({ key: "trousers-grey", title: "Mid-grey wool trousers", category: "bottoms", subcategory: "dress-trousers", color: "grey", fit: "slim", material: "wool", pattern: "solid", formality: 4, seasons: ["spring", "autumn", "winter"], occasions: ["business-professional", "business-casual", "formal-event", "date-night"], priceLow: 80, priceHigh: 220 }),
  cand({ key: "trousers-charcoal", title: "Charcoal wool trousers", category: "bottoms", subcategory: "dress-trousers", color: "charcoal", fit: "slim", material: "wool", pattern: "solid", formality: 4, seasons: ["spring", "autumn", "winter"], occasions: ["business-professional", "business-casual", "formal-event", "date-night"], priceLow: 80, priceHigh: 220 }),
  cand({ key: "linen-cream", title: "Cream linen trousers", category: "bottoms", subcategory: "linen-trousers", color: "cream", fit: "relaxed", material: "linen", pattern: "solid", formality: 3, seasons: ["summer", "spring"], occasions: ["smart-casual", "date-night", "everyday-casual"], priceLow: 40, priceHigh: 120 }),
  cand({ key: "shorts-navy", title: "Navy chino shorts", category: "bottoms", subcategory: "shorts", color: "navy", fit: "regular", material: "twill", pattern: "solid", formality: 1, seasons: ["summer"], occasions: ["everyday-casual", "lounge"], priceLow: 25, priceHigh: 70 }),
  cand({ key: "sneakers-white", title: "White leather sneakers", category: "shoes", subcategory: "sneakers", color: "white", fit: "regular", material: "leather", pattern: "solid", formality: 2, seasons: ["spring", "summer", "autumn"], occasions: ["everyday-casual", "smart-casual", "streetwear"], priceLow: 70, priceHigh: 180 }),
  cand({ key: "loafers-brown", title: "Brown suede loafers", category: "shoes", subcategory: "loafers", color: "brown", fit: "regular", material: "suede", pattern: "solid", formality: 4, seasons: ["spring", "summer", "autumn"], occasions: ["smart-casual", "business-casual", "date-night"], priceLow: 90, priceHigh: 260 }),
  cand({ key: "derbies-black", title: "Black leather derbies", category: "shoes", subcategory: "derbies", color: "black", fit: "regular", material: "leather", pattern: "solid", formality: 5, seasons: all4, occasions: ["business-professional", "formal-event", "business-casual"], priceLow: 100, priceHigh: 300 }),
  cand({ key: "chelsea-brown", title: "Brown suede Chelsea boots", category: "shoes", subcategory: "chelsea-boots", color: "tan", fit: "regular", material: "suede", pattern: "solid", formality: 3, seasons: ["autumn", "winter", "spring"], occasions: ["smart-casual", "date-night", "everyday-casual"], priceLow: 120, priceHigh: 300 }),
  cand({ key: "chelsea-black", title: "Black leather Chelsea boots", category: "shoes", subcategory: "chelsea-boots", color: "black", fit: "regular", material: "leather", pattern: "solid", formality: 3, seasons: ["autumn", "winter", "spring"], occasions: ["smart-casual", "date-night", "streetwear"], priceLow: 120, priceHigh: 300 }),
  cand({ key: "blazer-navy", title: "Navy unstructured blazer", category: "outerwear", subcategory: "blazer", color: "navy", fit: "slim", material: "wool", pattern: "solid", formality: 4, seasons: ["spring", "autumn", "winter"], occasions: ["business-casual", "business-professional", "smart-casual", "date-night"], priceLow: 120, priceHigh: 400 }),
  cand({ key: "overcoat-charcoal", title: "Charcoal wool overcoat", category: "outerwear", subcategory: "overcoat", color: "charcoal", fit: "regular", material: "wool", pattern: "solid", formality: 4, seasons: ["winter", "autumn"], occasions: ["business-professional", "business-casual", "smart-casual", "date-night"], priceLow: 150, priceHigh: 500 }),
  cand({ key: "overcoat-camel", title: "Camel wool overcoat", category: "outerwear", subcategory: "overcoat", color: "tan", fit: "regular", material: "wool", pattern: "solid", formality: 4, seasons: ["winter", "autumn"], occasions: ["business-casual", "smart-casual", "date-night"], priceLow: 150, priceHigh: 500 }),
  cand({ key: "leather-jacket-black", title: "Black leather jacket", category: "outerwear", subcategory: "leather-jacket", color: "black", fit: "slim", material: "leather", pattern: "solid", formality: 3, seasons: ["spring", "autumn"], occasions: ["date-night", "streetwear", "everyday-casual"], priceLow: 150, priceHigh: 600 }),
  cand({ key: "chore-olive", title: "Olive chore jacket", category: "outerwear", subcategory: "chore-coat", color: "olive", fit: "regular", material: "canvas", pattern: "solid", formality: 2, seasons: ["spring", "autumn"], occasions: ["everyday-casual", "smart-casual"], priceLow: 60, priceHigh: 200 }),
  cand({ key: "puffer-black", title: "Black puffer jacket", category: "outerwear", subcategory: "puffer", color: "black", fit: "regular", material: "nylon", pattern: "solid", formality: 1, seasons: ["winter"], occasions: ["everyday-casual", "streetwear", "lounge"], priceLow: 80, priceHigh: 300 }),
  cand({ key: "sweater-grey", title: "Grey merino crewneck", category: "tops", subcategory: "sweater", color: "grey", fit: "regular", material: "merino", pattern: "solid", formality: 3, seasons: ["autumn", "winter", "spring"], occasions: ["business-casual", "smart-casual", "everyday-casual", "date-night"], priceLow: 50, priceHigh: 150 }),
  cand({ key: "sweater-navy", title: "Navy merino crewneck", category: "tops", subcategory: "sweater", color: "navy", fit: "regular", material: "merino", pattern: "solid", formality: 3, seasons: ["autumn", "winter", "spring"], occasions: ["business-casual", "smart-casual", "everyday-casual"], priceLow: 50, priceHigh: 150 }),
  cand({ key: "oxford-white", title: "White oxford shirt", category: "tops", subcategory: "casual-shirt", color: "white", fit: "regular", material: "oxford", pattern: "solid", formality: 3, seasons: all4, occasions: ["business-casual", "smart-casual", "everyday-casual", "date-night"], priceLow: 35, priceHigh: 110 }),
  cand({ key: "oxford-blue", title: "Light blue oxford shirt", category: "tops", subcategory: "casual-shirt", color: "light-blue", fit: "regular", material: "oxford", pattern: "solid", formality: 3, seasons: all4, occasions: ["business-casual", "smart-casual", "everyday-casual"], priceLow: 35, priceHigh: 110 }),
  cand({ key: "tee-grey", title: "Heather grey tee", category: "tops", subcategory: "t-shirt", color: "grey", fit: "regular", material: "cotton", pattern: "solid", formality: 2, seasons: ["spring", "summer", "autumn"], occasions: ["everyday-casual", "streetwear", "lounge"], priceLow: 15, priceHigh: 45 }),
  cand({ key: "belt-brown", title: "Brown leather belt", category: "accessories", subcategory: "belt", color: "brown", fit: "regular", material: "leather", pattern: "solid", formality: 3, seasons: all4, occasions: ["smart-casual", "business-casual", "everyday-casual"], priceLow: 25, priceHigh: 90 }),
  cand({ key: "belt-black", title: "Black leather belt", category: "accessories", subcategory: "belt", color: "black", fit: "regular", material: "leather", pattern: "solid", formality: 4, seasons: all4, occasions: ["business-professional", "formal-event", "date-night"], priceLow: 25, priceHigh: 90 }),
];

export function candidateToItem(c: Candidate): EngineItem {
  return {
    id: `virtual:${c.key}`,
    name: c.title,
    category: c.category,
    subcategory: c.subcategory,
    primaryColor: c.color,
    secondaryColor: null,
    pattern: c.pattern,
    material: c.material,
    fit: c.fit,
    formality: c.formality,
    seasons: c.seasons,
    occasions: c.occasions,
    favorite: false,
    unavailable: false,
    wearCount: 0,
    source: "user",
    virtual: true,
  };
}

/** Owned if something in the same subcategory shares the color family. */
function alreadyOwned(c: Candidate, items: EngineItem[]) {
  const fam = COLOR_BY_ID[c.color]?.family;
  return items.some((i) => i.subcategory === c.subcategory && COLOR_BY_ID[i.primaryColor]?.family === fam);
}

export interface Recommendation {
  key: string;
  title: string;
  category: Category;
  subcategory: string;
  color: string;
  fit: Fit;
  reason: string;
  complements: { id: string; name: string }[];
  newOutfits: number;
  assumes: string[];
  priceLow: number;
  priceHigh: number;
  priority: "high" | "medium" | "low";
  rankScore: number;
  /** occasions this item would newly make viable */
  unlocksOccasions: string[];
  preview: { components: { itemId: string; slot: Slot }[]; score: number }[];
}

export interface Insight {
  kind: "category" | "color" | "occasion" | "hard-to-style" | "duplicate" | "season" | "essential";
  severity: "high" | "medium" | "low";
  title: string;
  detail: string;
  itemIds?: string[];
}

export interface GapReport {
  generatedAt: string;
  method: "rule-based";
  itemCount: number;
  viableOutfits: number;
  insights: Insight[];
  recommendations: Recommendation[];
  occasionCoverage: { occasion: string; label: string; bestScore: number | null; viable: number }[];
  seasonCoverage: { season: Season; tops: number; bottoms: number; shoes: number; outerwear: number }[];
}

// Stand-ins used ONLY to estimate outfits when an entire category is empty.
const STAND_INS: Partial<Record<Category, string>> = { bottoms: "jeans-indigo", shoes: "sneakers-white" };

export function analyzeGaps(itemsIn: EngineItem[], weights: EngineWeights, prefs: Pick<StylingPreferences, "favoriteColors" | "avoidColors" | "preferredStyles">): GapReport {
  const items = itemsIn.filter((i) => !i.unavailable);
  const insights: Insight[] = [];
  const byCat = Object.fromEntries(CATEGORIES.map((c) => [c, items.filter((i) => i.category === c)])) as Record<Category, EngineItem[]>;
  const nameOf = new Map(items.map((i) => [i.id, i.name]));

  // ---- Missing essentials / category balance
  for (const c of ["tops", "bottoms", "shoes"] as Category[]) {
    if (byCat[c].length === 0)
      insights.push({ kind: "essential", severity: "high", title: `No ${CATEGORY_LABELS[c].toLowerCase()} recorded`, detail: `Complete outfits need a top, bottoms and shoes. Add the ${CATEGORY_LABELS[c].toLowerCase()} you own — or treat this as the first purchase.` });
  }
  if (byCat.outerwear.length === 0)
    insights.push({ kind: "category", severity: "medium", title: "No outerwear", detail: "Nothing to finish a look or handle cold weather. A blazer or coat multiplies what your tops can do." });
  const tops = byCat.tops.length, bottoms = byCat.bottoms.length, shoes = byCat.shoes.length;
  if (bottoms > 0 && tops / bottoms > 4)
    insights.push({ kind: "category", severity: "medium", title: "Bottoms are outnumbered", detail: `${tops} tops share ${bottoms} pair${bottoms === 1 ? "" : "s"} of bottoms (${(tops / bottoms).toFixed(1)}:1). Around 3:1 keeps tops from repeating the same trousers.` });
  if (shoes > 0 && shoes < 3)
    insights.push({ kind: "category", severity: "low", title: "Limited shoe rotation", detail: `${shoes} pair${shoes === 1 ? "" : "s"} of shoes. Three (casual, smart-casual, dress) cover most occasions.` });

  // ---- Color distribution
  const clothing = items.filter((i) => i.category !== "accessories");
  if (clothing.length >= 6) {
    const counts = new Map<string, number>();
    for (const i of clothing) counts.set(i.primaryColor, (counts.get(i.primaryColor) ?? 0) + 1);
    const [topColor, n] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    if (n / clothing.length >= 0.35)
      insights.push({ kind: "color", severity: "low", title: `${Math.round((n / clothing.length) * 100)}% of your clothing is ${COLOR_BY_ID[topColor]?.label.toLowerCase()}`, detail: "A strong signature, but many pieces will read alike. Mid-tones and earth tones add range." });
    const lights = clothing.filter((i) => (COLOR_BY_ID[i.primaryColor]?.l ?? 50) >= 70).length;
    const darks = clothing.filter((i) => (COLOR_BY_ID[i.primaryColor]?.l ?? 50) <= 30).length;
    if (darks > 0 && lights / clothing.length < 0.15)
      insights.push({ kind: "color", severity: "low", title: "Few light pieces", detail: "Most garments are dark, which limits light/dark contrast. A light top or trouser opens up combinations." });
    const accents = clothing.filter((i) => COLOR_BY_ID[i.primaryColor]?.role === "accent").length;
    if (accents === 0)
      insights.push({ kind: "color", severity: "low", title: "No accent colors", detail: "Everything is neutral. That's versatile — one muted accent (sage, rust, burgundy) would add personality." });
  }

  // ---- Duplicates
  const groups = new Map<string, EngineItem[]>();
  for (const i of clothing) {
    const k = `${i.subcategory}|${i.primaryColor}`;
    groups.set(k, [...(groups.get(k) ?? []), i]);
  }
  for (const [k, g] of groups) {
    if (g.length >= 2) {
      const [sub, col] = k.split("|");
      insights.push({ kind: "duplicate", severity: "low", title: `${g.length} × ${COLOR_BY_ID[col]?.label.toLowerCase()} ${SUBCATEGORY_BY_ID[sub]?.label.toLowerCase()}`, detail: "These fill the same role. Skip buying more of this until other gaps are covered.", itemIds: g.map((i) => i.id) });
    }
  }

  // ---- Versatility / hard to style
  const vers = versatility(items, weights);
  const baselineViable = enumerateViable(items, weights).length;
  if (bottoms > 0 && shoes > 0) {
    const hard = clothing.filter((i) => (vers.get(i.id) ?? 0) <= 1);
    if (hard.length)
      insights.push({ kind: "hard-to-style", severity: hard.length > 3 ? "medium" : "low", title: `${hard.length} item${hard.length === 1 ? " is" : "s are"} hard to style`, detail: `${hard.slice(0, 4).map((i) => i.name).join(", ")}${hard.length > 4 ? "…" : ""} appear in at most one viable outfit with what you own.`, itemIds: hard.map((i) => i.id) });
  }

  // ---- Occasion coverage
  const occasionCoverage = OCCASIONS.map((o) => {
    const res = generateOutfits(items, { occasion: o.id }, { weights, count: 5 });
    const good = res.filter((r) => r.score.total >= VIABLE_THRESHOLD && r.score.incomplete.length === 0);
    return { occasion: o.id as string, label: o.label as string, bestScore: res[0] && !res[0].score.incomplete.length ? res[0].score.total : null, viable: good.length };
  });
  for (const oc of occasionCoverage) {
    if (oc.viable === 0 && oc.occasion !== "lounge")
      insights.push({ kind: "occasion", severity: ["business-professional", "business-casual", "smart-casual", "everyday-casual"].includes(oc.occasion) ? "high" : "medium", title: `No strong outfit for ${oc.label.toLowerCase()}`, detail: oc.bestScore ? `Best combination scores ${oc.bestScore}.` : "No complete combination possible yet." });
  }

  // ---- Season coverage
  const seasonCoverage = SEASONS.map((s) => ({
    season: s,
    tops: byCat.tops.filter((i) => i.seasons.includes(s)).length,
    bottoms: byCat.bottoms.filter((i) => i.seasons.includes(s)).length,
    shoes: byCat.shoes.filter((i) => i.seasons.includes(s)).length,
    outerwear: byCat.outerwear.filter((i) => i.seasons.includes(s)).length,
  }));
  for (const sc of seasonCoverage) {
    const missing = (["tops", "bottoms", "shoes"] as const).filter((k) => byCat[k].length > 0 && sc[k] === 0);
    if (missing.length) insights.push({ kind: "season", severity: "medium", title: `${SEASON_LABELS[sc.season]} gap`, detail: `No ${missing.join(" or ")} tagged for ${SEASON_LABELS[sc.season].toLowerCase()}.` });
    if (sc.season === "winter" && sc.outerwear === 0 && byCat.tops.length) insights.push({ kind: "season", severity: "medium", title: "Nothing warm to wear over winter outfits", detail: "No coat tagged for winter." });
  }

  // ---- Candidate recommendations
  const missingCats = (Object.keys(STAND_INS) as Category[]).filter((c) => byCat[c].length === 0);
  const recs: Recommendation[] = [];
  const weakOccasions = new Set(occasionCoverage.filter((o) => o.viable === 0).map((o) => o.occasion));

  for (const c of CANDIDATES) {
    if (alreadyOwned(c, items)) continue;
    const virtual = candidateToItem(c);
    const standIns = missingCats.filter((mc) => mc !== c.category).map((mc) => candidateToItem(CANDIDATES.find((x) => x.key === STAND_INS[mc])!));
    const pool = [...items, ...standIns];
    const viable = enumerateViable(pool, weights, { mustInclude: virtual });
    const newOutfits = viable.length;

    const partnerCounts = new Map<string, number>();
    for (const o of viable) for (const id of o.itemIds) if (!id.startsWith("virtual:")) partnerCounts.set(id, (partnerCounts.get(id) ?? 0) + 1);
    const complements = [...partnerCounts.entries()]
      .filter(([id]) => items.find((i) => i.id === id)?.category !== "accessories")
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([id]) => ({ id, name: nameOf.get(id) ?? id }));

    // occasions this item would unlock
    const unlocks: string[] = [];
    for (const occ of c.occasions) {
      if (!weakOccasions.has(occ)) continue;
      const res = generateOutfits([...pool, virtual], { occasion: occ }, { weights, count: 1, locked: [{ itemId: virtual.id, slot: defaultSlotFor(virtual) }] });
      if (res[0] && res[0].score.total >= VIABLE_THRESHOLD && !res[0].score.incomplete.length) unlocks.push(occ);
    }

    const preview = [...viable].sort((a, b) => b.score - a.score).filter(uniqueTops()).slice(0, 3).map((v) => ({ components: v.components, score: v.score }));

    const pref =
      (prefs.favoriteColors.includes(c.color) ? 0.5 : 0) -
      (prefs.avoidColors.includes(c.color) ? 1 : 0) +
      prefs.preferredStyles.reduce((s, st) => s + styleAffinity(virtual, st), 0) / Math.max(1, prefs.preferredStyles.length) * 0.5;

    recs.push({
      key: c.key,
      title: c.title,
      category: c.category,
      subcategory: c.subcategory,
      color: c.color,
      fit: c.fit,
      reason: "",
      complements,
      newOutfits,
      assumes: standIns.map((s) => s.name),
      priceLow: c.priceLow,
      priceHigh: c.priceHigh,
      priority: "low",
      rankScore: pref, // finalised below
      unlocksOccasions: unlocks,
      preview,
    });
  }

  const maxNew = Math.max(1, ...recs.map((r) => r.newOutfits));
  const maxPrice = Math.max(1, ...recs.map((r) => (r.priceLow + r.priceHigh) / 2));
  for (const r of recs) {
    const c = CANDIDATES.find((x) => x.key === r.key)!;
    const breadth = c.seasons.length / 4;
    const versatilityN = (r.newOutfits / maxNew) * (0.6 + 0.4 * breadth) * (r.category === "accessories" ? 0.35 : 1);
    const coverage = Math.min(1, r.unlocksOccasions.length / 2 + (missingCats.includes(r.category) ? 0.6 : 0) + (byCat[r.category].length === 0 ? 0.4 : 0));
    const cost = 1 - (r.priceLow + r.priceHigh) / 2 / maxPrice;
    const pref = Math.max(-1, Math.min(1, r.rankScore));
    r.rankScore = Math.round((0.45 * versatilityN + 0.25 * coverage + 0.15 * (pref + 1) / 2 + 0.15 * cost) * 100);
    r.reason = buildReason(r, byCat, nameOf);
  }
  recs.sort((a, b) => b.rankScore - a.rankScore);
  recs.forEach((r, idx) => {
    r.priority = idx < 3 || missingCats.includes(r.category) ? "high" : idx < 8 ? "medium" : "low";
  });

  return {
    generatedAt: new Date().toISOString(),
    method: "rule-based",
    itemCount: items.length,
    viableOutfits: baselineViable,
    insights: insights.sort((a, b) => sev(a.severity) - sev(b.severity)),
    recommendations: recs.filter((r) => r.newOutfits > 0 || r.unlocksOccasions.length > 0).slice(0, 12),
    occasionCoverage,
    seasonCoverage,
  };
}

const sev = (s: Insight["severity"]) => (s === "high" ? 0 : s === "medium" ? 1 : 2);

function defaultSlotFor(i: EngineItem): Slot {
  if (i.category === "bottoms") return "bottom";
  if (i.category === "shoes") return "shoes";
  if (i.category === "outerwear") return "outerwear";
  if (i.category === "accessories") return "accessory";
  const m = SUBCATEGORY_BY_ID[i.subcategory];
  return m?.layer === "mid" && !m.standalone ? "layer" : "base";
}

function uniqueTops() {
  const seen = new Set<string>();
  return (v: { components: { itemId: string; slot: Slot }[] }) => {
    const top = v.components.find((c) => c.slot === "base")?.itemId ?? "";
    if (seen.has(top)) return false;
    seen.add(top);
    return true;
  };
}

function buildReason(r: Recommendation, byCat: Record<Category, EngineItem[]>, nameOf: Map<string, string>): string {
  const parts: string[] = [];
  const catCount = byCat[r.category].length;
  if (catCount === 0) parts.push(`You have no ${CATEGORY_LABELS[r.category].toLowerCase()} recorded`);
  else if (r.category === "bottoms" && byCat.tops.length / catCount > 3) parts.push(`Your ${byCat.tops.length} tops share only ${catCount} pair${catCount === 1 ? "" : "s"} of bottoms`);
  if (r.newOutfits > 0) parts.push(`it pairs with ${r.complements.length >= 3 ? `${r.complements.length}+ pieces you own` : r.complements.map((c) => nameOf.get(c.id) ?? c.name).join(" and ")} for ~${r.newOutfits} viable outfit${r.newOutfits === 1 ? "" : "s"}`);
  if (r.unlocksOccasions.length) parts.push(`fills your ${r.unlocksOccasions.map((o) => OCCASIONS.find((x) => x.id === o)?.label.toLowerCase()).join(" and ")} gap`);
  const s = parts.join("; ");
  return s ? s.charAt(0).toUpperCase() + s.slice(1) + "." : "Rounds out your wardrobe.";
}
