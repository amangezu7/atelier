/**
 * Supabase / Postgres repository.
 *
 * Uses a per-request client authenticated as the signed-in user, so row-level
 * security (supabase/schema.sql) is the hard boundary; the explicit user_id
 * filters below are defence in depth. Column names are snake_case in SQL and
 * mapped to the camelCase domain models here.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DEFAULT_WEIGHTS,
  type ClothingItem,
  type Database,
  type Id,
  type OutfitComponent,
  type OutfitWithItems,
  type StylingPreferences,
  type WearEvent,
  type WishlistItem,
} from "@/lib/domain/models";
import type { ItemInput } from "@/lib/domain/validation";
import { buildSeed } from "../seed/build";
import { RepoError } from "./local";
import type { ItemCreate, OutfitWrite, WardrobeRepository } from "./types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (s: string) => UUID.test(s);
const now = () => new Date().toISOString();

type Row = Record<string, unknown>;

function fail(error: { message: string; code?: string } | null, what: string): never {
  console.error(`[supabase] ${what}:`, error);
  if (error?.code === "23505") throw new RepoError(409, "That already exists");
  if (error?.code === "42501") throw new RepoError(403, "Not allowed");
  if (error?.code === "23503") throw new RepoError(400, "Refers to something that doesn't exist");
  throw new RepoError(500, `Database error while trying to ${what}`);
}

// ---------------------------------------------------------------- mapping

export const imageUrlFromPath = (p: unknown): string | null => {
  if (typeof p !== "string" || !p) return null;
  return p.startsWith("/") ? p : `/api/images/${p}`; // "/seed/…" stays a static asset
};
const pathFromImageUrl = (u: string | null | undefined): string | null => {
  if (!u) return null;
  return u.startsWith("/api/images/") ? u.slice("/api/images/".length) : u;
};

const toItem = (r: Row): ClothingItem => ({
  id: r.id as string,
  userId: r.user_id as string,
  name: r.name as string,
  category: r.category as ClothingItem["category"],
  subcategory: r.subcategory as string,
  primaryColor: r.primary_color as string,
  secondaryColor: (r.secondary_color as string) ?? null,
  pattern: r.pattern as string,
  material: r.material as string,
  fit: r.fit as ClothingItem["fit"],
  formality: r.formality as number,
  seasons: (r.seasons as ClothingItem["seasons"]) ?? [],
  occasions: (r.occasions as ClothingItem["occasions"]) ?? [],
  brand: (r.brand as string) ?? null,
  purchasePrice: r.purchase_price == null ? null : Number(r.purchase_price),
  purchaseDate: (r.purchase_date as string) ?? null,
  wearCount: (r.wear_count as number) ?? 0,
  notes: (r.notes as string) ?? null,
  favorite: !!r.favorite,
  unavailable: !!r.unavailable,
  imageUrl: imageUrlFromPath(r.image_path),
  source: r.source as ClothingItem["source"],
  attributeSource: (r.attribute_source as ClothingItem["attributeSource"]) ?? "manual",
  createdAt: r.created_at as string,
  updatedAt: r.updated_at as string,
});

const itemRow = (userId: Id, i: ItemInput & { source?: ClothingItem["source"] }) => ({
  user_id: userId,
  name: i.name,
  category: i.category,
  subcategory: i.subcategory,
  primary_color: i.primaryColor,
  secondary_color: i.secondaryColor ?? null,
  pattern: i.pattern,
  material: i.material,
  fit: i.fit,
  formality: i.formality,
  seasons: i.seasons,
  occasions: i.occasions,
  brand: i.brand ?? null,
  purchase_price: i.purchasePrice ?? null,
  purchase_date: i.purchaseDate ?? null,
  wear_count: i.wearCount ?? 0,
  notes: i.notes ?? null,
  favorite: i.favorite ?? false,
  unavailable: i.unavailable ?? false,
  image_path: pathFromImageUrl(i.imageUrl),
  ...(i.source ? { source: i.source } : {}),
});

const toComponent = (r: Row): OutfitComponent => ({ id: r.id as string, outfitId: r.outfit_id as string, itemId: r.item_id as string, slot: r.slot as OutfitComponent["slot"], position: r.position as number });

const toOutfit = (r: Row): OutfitWithItems => ({
  id: r.id as string,
  userId: r.user_id as string,
  name: r.name as string,
  occasion: (r.occasion as OutfitWithItems["occasion"]) ?? null,
  seasons: (r.seasons as OutfitWithItems["seasons"]) ?? [],
  rating: (r.rating as number) ?? 0,
  favorite: !!r.favorite,
  compatibilityScore: (r.compatibility_score as number) ?? null,
  scoreBreakdown: (r.score_breakdown as OutfitWithItems["scoreBreakdown"]) ?? null,
  notes: (r.notes as string) ?? null,
  source: r.source as OutfitWithItems["source"],
  createdAt: r.created_at as string,
  updatedAt: r.updated_at as string,
  components: ((r.outfit_components as Row[]) ?? []).map(toComponent).sort((a, b) => a.position - b.position),
});

const outfitRow = (userId: Id, o: Partial<OutfitWrite>) => {
  const r: Row = { user_id: userId };
  if (o.name !== undefined) r.name = o.name;
  if (o.occasion !== undefined) r.occasion = o.occasion;
  if (o.seasons !== undefined) r.seasons = o.seasons;
  if (o.rating !== undefined) r.rating = o.rating;
  if (o.favorite !== undefined) r.favorite = o.favorite;
  if (o.notes !== undefined) r.notes = o.notes;
  if (o.source !== undefined) r.source = o.source;
  if (o.compatibilityScore !== undefined) r.compatibility_score = o.compatibilityScore;
  if (o.scoreBreakdown !== undefined) r.score_breakdown = o.scoreBreakdown;
  return r;
};

const toWear = (r: Row): WearEvent => ({
  id: r.id as string,
  userId: r.user_id as string,
  wornOn: r.worn_on as string,
  outfitId: (r.outfit_id as string) ?? null,
  itemIds: ((r.wear_event_items as Row[]) ?? []).map((x) => x.item_id as string),
  createdAt: r.created_at as string,
});

const toWish = (r: Row): WishlistItem => ({
  id: r.id as string,
  userId: r.user_id as string,
  title: r.title as string,
  category: r.category as WishlistItem["category"],
  subcategory: r.subcategory as string,
  color: r.color as string,
  fit: r.fit as WishlistItem["fit"],
  reason: (r.reason as string) ?? null,
  priceLow: r.price_low == null ? null : Number(r.price_low),
  priceHigh: r.price_high == null ? null : Number(r.price_high),
  priority: r.priority as WishlistItem["priority"],
  status: r.status as WishlistItem["status"],
  notes: (r.notes as string) ?? null,
  recommendationKey: (r.recommendation_key as string) ?? null,
  createdAt: r.created_at as string,
  purchasedAt: (r.purchased_at as string) ?? null,
});

const defaultPrefs = (userId: Id): StylingPreferences => ({
  userId,
  weights: { ...DEFAULT_WEIGHTS },
  favoriteColors: [],
  avoidColors: [],
  preferredStyles: [],
  temperatureUnit: "F",
  repeatWindowDays: 7,
  includePlaceholders: true,
  updatedAt: now(),
});

const OUTFIT_SELECT = "*, outfit_components(*)";
const WEAR_SELECT = "*, wear_event_items(item_id)";

// ---------------------------------------------------------------- repository

export class SupabaseRepository implements WardrobeRepository {
  constructor(private db: SupabaseClient) {}

  /**
   * First visit of a new account: create the profile and copy the sample
   * wardrobe in. The profile insert is the lock — only the request that
   * actually inserts it seeds, so concurrent first requests don't duplicate.
   */
  async ensureUser(userId: Id, email: string | null) {
    const { data: existing, error: e0 } = await this.db.from("profiles").select("id").eq("id", userId).maybeSingle();
    if (e0) fail(e0, "load your profile");
    if (existing) return;
    const { data: inserted, error } = await this.db
      .from("profiles")
      .upsert({ id: userId, display_name: email?.split("@")[0] ?? "Me" }, { onConflict: "id", ignoreDuplicates: true })
      .select("id");
    if (error) fail(error, "create your profile");
    if (inserted?.length) await this.insertSamples(userId, { items: true, outfits: true });
  }

  /** Copy seed items/outfits for this user with fresh UUIDs. Skips samples already present (by source + name). */
  private async insertSamples(userId: Id, what: { items: boolean; outfits: boolean }) {
    const seed = buildSeed(userId, false);
    const { data: have, error } = await this.db.from("clothing_items").select("id, name, source").eq("user_id", userId).neq("source", "user");
    if (error) fail(error, "check sample items");
    const byKey = new Map((have ?? []).map((r) => [`${r.source}|${r.name}`, r.id as string]));
    const idMap = new Map<string, string>();
    for (const it of seed.items) {
      const existingId = byKey.get(`${it.source}|${it.name}`);
      if (existingId) idMap.set(it.id, existingId);
    }
    if (what.items) {
      const missing = seed.items.filter((it) => !idMap.has(it.id));
      if (missing.length) {
        const rows = missing.map((it) => ({ ...itemRow(userId, { ...it, source: it.source }), id: crypto.randomUUID() }));
        missing.forEach((it, n) => idMap.set(it.id, rows[n].id));
        const { error: e2 } = await this.db.from("clothing_items").insert(rows);
        if (e2) fail(e2, "add sample items");
      }
    }
    if (what.outfits) {
      const { data: haveO, error: e3 } = await this.db.from("outfits").select(OUTFIT_SELECT).eq("user_id", userId).eq("source", "sample");
      if (e3) fail(e3, "check sample outfits");
      const existing = new Map((haveO ?? []).map((r) => [r.name as string, toOutfit(r)]));
      for (const o of seed.outfits) {
        const comps = seed.outfitComponents.filter((c) => c.outfitId === o.id && idMap.has(c.itemId));
        const prev = existing.get(o.name);
        if (prev) {
          // re-attach pieces (e.g. placeholders) that were removed
          const present = new Set(prev.components.map((c) => c.itemId));
          const add = comps.filter((c) => !present.has(idMap.get(c.itemId)!)).map((c) => ({ outfit_id: prev.id, item_id: idMap.get(c.itemId)!, slot: c.slot, position: c.position }));
          if (add.length) {
            const { error: e4 } = await this.db.from("outfit_components").insert(add);
            if (e4) fail(e4, "repair sample outfits");
          }
          continue;
        }
        if (!comps.length) continue;
        await this.createOutfit(userId, {
          name: o.name, occasion: o.occasion, seasons: o.seasons, rating: o.rating, favorite: o.favorite, notes: o.notes, source: "sample",
          compatibilityScore: o.compatibilityScore, scoreBreakdown: o.scoreBreakdown,
          components: comps.map((c) => ({ itemId: idMap.get(c.itemId)!, slot: c.slot })),
        });
      }
    }
  }

  // ---- items
  async listItems(userId: Id) {
    const { data, error } = await this.db.from("clothing_items").select("*").eq("user_id", userId).order("created_at", { ascending: false });
    if (error) fail(error, "load your wardrobe");
    return (data ?? []).map(toItem);
  }
  async getItem(userId: Id, id: Id) {
    if (!isUuid(id)) return null;
    const { data, error } = await this.db.from("clothing_items").select("*").eq("user_id", userId).eq("id", id).maybeSingle();
    if (error) fail(error, "load the item");
    return data ? toItem(data) : null;
  }
  async createItem(userId: Id, input: ItemCreate) {
    const { data, error } = await this.db.from("clothing_items").insert(itemRow(userId, input)).select("*").single();
    if (error) fail(error, "save the item");
    return toItem(data);
  }
  async updateItem(userId: Id, id: Id, input: ItemInput) {
    if (!isUuid(id)) return null;
    const prev = await this.getItem(userId, id);
    if (!prev) return null;
    const row: Row = { ...itemRow(userId, input), updated_at: now() };
    if (prev.source === "placeholder" && input.imageUrl && input.imageUrl !== prev.imageUrl) row.source = "user";
    const { data, error } = await this.db.from("clothing_items").update(row).eq("user_id", userId).eq("id", id).select("*").maybeSingle();
    if (error) fail(error, "update the item");
    return data ? toItem(data) : null;
  }
  async deleteItem(userId: Id, id: Id) {
    const item = await this.getItem(userId, id);
    if (!item) return { deleted: false, imageUrl: null };
    const { data: comps } = await this.db.from("outfit_components").select("outfit_id").eq("item_id", id);
    const { error } = await this.db.from("clothing_items").delete().eq("user_id", userId).eq("id", id);
    if (error) fail(error, "delete the item");
    await this.cleanupOutfits(userId, [...new Set((comps ?? []).map((c) => c.outfit_id as string))]);
    return { deleted: true, imageUrl: item.imageUrl };
  }

  /** After items were removed: delete outfits left empty, mark the rest's score stale. */
  private async cleanupOutfits(userId: Id, outfitIds: string[]) {
    if (!outfitIds.length) return;
    const { data } = await this.db.from("outfits").select("id, outfit_components(id)").eq("user_id", userId).in("id", outfitIds);
    const empty = (data ?? []).filter((o) => !(o.outfit_components as Row[])?.length).map((o) => o.id as string);
    if (empty.length) await this.db.from("outfits").delete().eq("user_id", userId).in("id", empty);
    const rest = outfitIds.filter((x) => !empty.includes(x));
    if (rest.length) await this.db.from("outfits").update({ compatibility_score: null, score_breakdown: null }).eq("user_id", userId).in("id", rest);
  }

  // ---- outfits
  async listOutfits(userId: Id) {
    const { data, error } = await this.db.from("outfits").select(OUTFIT_SELECT).eq("user_id", userId);
    if (error) fail(error, "load your outfits");
    return (data ?? []).map(toOutfit);
  }
  async getOutfit(userId: Id, id: Id) {
    if (!isUuid(id)) return null;
    const { data, error } = await this.db.from("outfits").select(OUTFIT_SELECT).eq("user_id", userId).eq("id", id).maybeSingle();
    if (error) fail(error, "load the outfit");
    return data ? toOutfit(data) : null;
  }
  private async assertOwned(userId: Id, itemIds: string[]) {
    if (itemIds.some((x) => !isUuid(x))) throw new RepoError(400, "Outfit references an item you don't own");
    const { data, error } = await this.db.from("clothing_items").select("id").eq("user_id", userId).in("id", itemIds);
    if (error) fail(error, "check items");
    if ((data ?? []).length !== new Set(itemIds).size) throw new RepoError(400, "Outfit references an item you don't own");
  }
  async createOutfit(userId: Id, input: OutfitWrite) {
    await this.assertOwned(userId, input.components.map((c) => c.itemId));
    const { data: o, error } = await this.db.from("outfits").insert(outfitRow(userId, input)).select("id").single();
    if (error) fail(error, "save the outfit");
    const rows = input.components.map((c, position) => ({ outfit_id: o.id, item_id: c.itemId, slot: c.slot, position }));
    const { error: e2 } = await this.db.from("outfit_components").insert(rows);
    if (e2) {
      await this.db.from("outfits").delete().eq("id", o.id); // manual rollback
      fail(e2, "save the outfit's pieces");
    }
    return (await this.getOutfit(userId, o.id as string))!;
  }
  async updateOutfit(userId: Id, id: Id, input: Partial<OutfitWrite>) {
    const existing = await this.getOutfit(userId, id);
    if (!existing) return null;
    const { components, ...rest } = input;
    const { error } = await this.db.from("outfits").update({ ...outfitRow(userId, rest), updated_at: now() }).eq("user_id", userId).eq("id", id);
    if (error) fail(error, "update the outfit");
    if (components) {
      await this.assertOwned(userId, components.map((c) => c.itemId));
      const { error: e1 } = await this.db.from("outfit_components").delete().eq("outfit_id", id);
      if (e1) fail(e1, "update the outfit's pieces");
      const { error: e2 } = await this.db.from("outfit_components").insert(components.map((c, position) => ({ outfit_id: id, item_id: c.itemId, slot: c.slot, position })));
      if (e2) {
        // restore the previous pieces so the outfit isn't left empty
        await this.db.from("outfit_components").insert(existing.components.map((c) => ({ outfit_id: id, item_id: c.itemId, slot: c.slot, position: c.position })));
        fail(e2, "update the outfit's pieces");
      }
    }
    return this.getOutfit(userId, id);
  }
  async deleteOutfit(userId: Id, id: Id) {
    if (!isUuid(id)) return false;
    const { data, error } = await this.db.from("outfits").delete().eq("user_id", userId).eq("id", id).select("id");
    if (error) fail(error, "delete the outfit");
    return (data ?? []).length > 0;
  }

  // ---- wear history
  async listWear(userId: Id) {
    const { data, error } = await this.db.from("wear_events").select(WEAR_SELECT).eq("user_id", userId).order("worn_on", { ascending: false });
    if (error) fail(error, "load wear history");
    return (data ?? []).map(toWear);
  }
  async recordWear(userId: Id, input: { wornOn: string; outfitId: Id | null; itemIds: Id[] }) {
    const ids = [...new Set(input.itemIds)];
    await this.assertOwned(userId, ids);
    const { data: ev, error } = await this.db.from("wear_events").insert({ user_id: userId, worn_on: input.wornOn, outfit_id: input.outfitId }).select("*").single();
    if (error) fail(error, "log the wear");
    const { error: e2 } = await this.db.from("wear_event_items").insert(ids.map((item_id) => ({ wear_event_id: ev.id, item_id })));
    if (e2) {
      await this.db.from("wear_events").delete().eq("id", ev.id);
      fail(e2, "log the wear");
    }
    const { error: e3 } = await this.db.rpc("adjust_wear_count", { item_ids: ids, delta: 1 });
    if (e3) fail(e3, "update wear counts");
    return toWear({ ...ev, wear_event_items: ids.map((item_id) => ({ item_id })) });
  }
  async deleteWear(userId: Id, id: Id) {
    if (!isUuid(id)) return false;
    const { data, error } = await this.db.from("wear_events").select(WEAR_SELECT).eq("user_id", userId).eq("id", id).maybeSingle();
    if (error) fail(error, "load the wear entry");
    if (!data) return false;
    const ev = toWear(data);
    const { error: e2 } = await this.db.from("wear_events").delete().eq("user_id", userId).eq("id", id);
    if (e2) fail(e2, "remove the wear entry");
    if (ev.itemIds.length) {
      const { error: e3 } = await this.db.rpc("adjust_wear_count", { item_ids: ev.itemIds, delta: -1 });
      if (e3) fail(e3, "update wear counts");
    }
    return true;
  }

  // ---- wishlist
  async listWishlist(userId: Id) {
    const { data, error } = await this.db.from("wishlist_items").select("*").eq("user_id", userId);
    if (error) fail(error, "load your wishlist");
    return (data ?? []).map(toWish);
  }
  async createWishlist(userId: Id, w: Omit<WishlistItem, "id" | "userId" | "createdAt" | "status" | "purchasedAt">) {
    const { data, error } = await this.db
      .from("wishlist_items")
      .insert({ user_id: userId, title: w.title, category: w.category, subcategory: w.subcategory, color: w.color, fit: w.fit, reason: w.reason, price_low: w.priceLow, price_high: w.priceHigh, priority: w.priority, notes: w.notes, recommendation_key: w.recommendationKey })
      .select("*")
      .single();
    if (error) fail(error, "add to your wishlist");
    return toWish(data);
  }
  async updateWishlist(userId: Id, id: Id, patch: Partial<Pick<WishlistItem, "status" | "priority" | "notes">>) {
    if (!isUuid(id)) return null;
    const row: Row = { ...patch };
    if (patch.status === "purchased") row.purchased_at = now();
    if (patch.status === "wanted") row.purchased_at = null;
    const { data, error } = await this.db.from("wishlist_items").update(row).eq("user_id", userId).eq("id", id).select("*").maybeSingle();
    if (error) fail(error, "update your wishlist");
    return data ? toWish(data) : null;
  }
  async deleteWishlist(userId: Id, id: Id) {
    if (!isUuid(id)) return false;
    const { data, error } = await this.db.from("wishlist_items").delete().eq("user_id", userId).eq("id", id).select("id");
    if (error) fail(error, "remove from your wishlist");
    return (data ?? []).length > 0;
  }

  // ---- preferences
  async getPreferences(userId: Id): Promise<StylingPreferences> {
    const { data, error } = await this.db.from("styling_preferences").select("*").eq("user_id", userId).maybeSingle();
    if (error) fail(error, "load preferences");
    if (!data) return defaultPrefs(userId);
    return {
      userId,
      weights: { ...DEFAULT_WEIGHTS, ...(data.weights as object) },
      favoriteColors: data.favorite_colors ?? [],
      avoidColors: data.avoid_colors ?? [],
      preferredStyles: data.preferred_styles ?? [],
      temperatureUnit: data.temperature_unit ?? "F",
      repeatWindowDays: data.repeat_window_days ?? 7,
      includePlaceholders: data.include_placeholders ?? true,
      updatedAt: data.updated_at,
    };
  }
  async updatePreferences(userId: Id, patch: Partial<Omit<StylingPreferences, "userId" | "updatedAt">>) {
    const next = { ...(await this.getPreferences(userId)), ...patch };
    const { error } = await this.db.from("styling_preferences").upsert(
      {
        user_id: userId,
        weights: next.weights,
        favorite_colors: next.favoriteColors,
        avoid_colors: next.avoidColors,
        preferred_styles: next.preferredStyles,
        temperature_unit: next.temperatureUnit,
        repeat_window_days: next.repeatWindowDays,
        include_placeholders: next.includePlaceholders,
        updated_at: now(),
      },
      { onConflict: "user_id" },
    );
    if (error) fail(error, "save preferences");
    return this.getPreferences(userId);
  }

  // ---- data management
  async restoreSamples(userId: Id) {
    await this.insertSamples(userId, { items: true, outfits: true });
  }
  async removePlaceholders(userId: Id) {
    const { data: ph, error } = await this.db.from("clothing_items").select("id").eq("user_id", userId).eq("source", "placeholder");
    if (error) fail(error, "find placeholders");
    const ids = (ph ?? []).map((r) => r.id as string);
    if (!ids.length) return 0;
    const { data: comps } = await this.db.from("outfit_components").select("outfit_id").in("item_id", ids);
    const { error: e2 } = await this.db.from("clothing_items").delete().eq("user_id", userId).in("id", ids);
    if (e2) fail(e2, "remove placeholders");
    await this.cleanupOutfits(userId, [...new Set((comps ?? []).map((c) => c.outfit_id as string))]);
    return ids.length;
  }
  async removeSampleOutfits(userId: Id) {
    const { data, error } = await this.db.from("outfits").delete().eq("user_id", userId).eq("source", "sample").select("id");
    if (error) fail(error, "remove sample outfits");
    return (data ?? []).length;
  }
  async clearAll(userId: Id) {
    const items = await this.listItems(userId);
    for (const t of ["wear_events", "outfits", "wishlist_items", "clothing_items"]) {
      const { error } = await this.db.from(t).delete().eq("user_id", userId);
      if (error) fail(error, "delete your data");
    }
    return { imageUrls: items.map((i) => i.imageUrl).filter((u): u is string => !!u) };
  }
  async exportAll(userId: Id): Promise<Partial<Database>> {
    const [items, outfits, wearEvents, wishlist, prefs] = await Promise.all([this.listItems(userId), this.listOutfits(userId), this.listWear(userId), this.listWishlist(userId), this.getPreferences(userId)]);
    return {
      version: 1,
      items,
      outfits: outfits.map((o) => { const { components, ...rest } = o; void components; return rest; }),
      outfitComponents: outfits.flatMap((o) => o.components),
      wearEvents,
      wishlist,
      preferences: [prefs],
    };
  }
}
