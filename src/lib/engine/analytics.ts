/** Dashboard metrics — every number here is computed from stored data. */
import type { ClothingItem, EngineWeights, OutfitWithItems, WearEvent } from "@/lib/domain/models";
import { CATEGORIES, OCCASIONS, SEASONS, type Category, type Season } from "@/lib/domain/taxonomy";
import { versatility } from "./generate";

export interface Analytics {
  totals: { items: number; outfits: number; favorites: number; unavailable: number; placeholders: number; wearEvents: number };
  byCategory: { category: Category; count: number }[];
  byColor: { color: string; count: number }[];
  mostVersatile: { id: string; name: string; outfits: number }[];
  mostWorn: { id: string; name: string; wearCount: number }[];
  leastWorn: { id: string; name: string; wearCount: number }[];
  spending: { total: number; pricedItems: number; unpricedItems: number };
  costPerWear: { id: string; name: string; price: number; wearCount: number; cpw: number }[];
  occasionCoverage: { occasion: string; label: string; savedOutfits: number; items: number }[];
  seasonCoverage: { season: Season; items: number; savedOutfits: number }[];
  recentWear: WearEvent[];
}

export function computeAnalytics(items: ClothingItem[], outfits: OutfitWithItems[], wear: WearEvent[], weights: EngineWeights): Analytics {
  const clothing = items.filter((i) => i.category !== "accessories");
  const vers = versatility(items, weights);
  const colorCounts = new Map<string, number>();
  for (const i of clothing) colorCounts.set(i.primaryColor, (colorCounts.get(i.primaryColor) ?? 0) + 1);
  const priced = items.filter((i) => i.purchasePrice != null);

  const byWear = [...clothing].sort((a, b) => b.wearCount - a.wearCount);
  return {
    totals: {
      items: items.length,
      outfits: outfits.length,
      favorites: items.filter((i) => i.favorite).length,
      unavailable: items.filter((i) => i.unavailable).length,
      placeholders: items.filter((i) => i.source === "placeholder").length,
      wearEvents: wear.length,
    },
    byCategory: CATEGORIES.map((c) => ({ category: c, count: items.filter((i) => i.category === c).length })),
    byColor: [...colorCounts.entries()].map(([color, count]) => ({ color, count })).sort((a, b) => b.count - a.count),
    mostVersatile: clothing
      .map((i) => ({ id: i.id, name: i.name, outfits: vers.get(i.id) ?? 0 }))
      .sort((a, b) => b.outfits - a.outfits)
      .slice(0, 5),
    mostWorn: byWear.filter((i) => i.wearCount > 0).slice(0, 5).map((i) => ({ id: i.id, name: i.name, wearCount: i.wearCount })),
    leastWorn: [...byWear].reverse().filter((i) => !i.unavailable).slice(0, 5).map((i) => ({ id: i.id, name: i.name, wearCount: i.wearCount })),
    spending: {
      total: Math.round(priced.reduce((s, i) => s + (i.purchasePrice ?? 0), 0) * 100) / 100,
      pricedItems: priced.length,
      unpricedItems: items.length - priced.length,
    },
    costPerWear: priced
      .map((i) => ({ id: i.id, name: i.name, price: i.purchasePrice!, wearCount: i.wearCount, cpw: Math.round((i.purchasePrice! / Math.max(1, i.wearCount)) * 100) / 100 }))
      .sort((a, b) => b.cpw - a.cpw),
    occasionCoverage: OCCASIONS.map((o) => ({
      occasion: o.id,
      label: o.label,
      savedOutfits: outfits.filter((x) => x.occasion === o.id).length,
      items: items.filter((i) => i.occasions.includes(o.id)).length,
    })),
    seasonCoverage: SEASONS.map((s) => ({
      season: s,
      items: items.filter((i) => i.seasons.includes(s)).length,
      savedOutfits: outfits.filter((o) => o.seasons.includes(s)).length,
    })),
    recentWear: [...wear].sort((a, b) => b.wornOn.localeCompare(a.wornOn) || b.createdAt.localeCompare(a.createdAt)).slice(0, 10),
  };
}
