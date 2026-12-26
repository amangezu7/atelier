/**
 * Local JSON-file repository (default backend).
 *
 * Stores everything in data/db.json. Writes are serialised through a promise
 * queue and written atomically (temp file + rename). Fine for one person on
 * one machine; use the Postgres/Supabase schema for multi-user deployments.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { nanoid } from "nanoid";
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
import type { ItemCreate, OutfitWrite, WardrobeRepository } from "./types";

export const DATA_DIR = process.env.WARDROBE_DATA_DIR ?? path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

const now = () => new Date().toISOString();
const id = (prefix: string) => `${prefix}_${nanoid(12)}`;

// Survive Next.js dev hot-reloads by keeping state on globalThis.
const g = globalThis as unknown as { __wardrobeDb?: Database; __wardrobeQueue?: Promise<unknown>; __wardrobeLoading?: Promise<Database> };

/** Load once; concurrent first requests share the same promise. */
function load(): Promise<Database> {
  if (g.__wardrobeDb) return Promise.resolve(g.__wardrobeDb);
  g.__wardrobeLoading ??= (async () => {
    let db: Database;
    try {
      db = JSON.parse(await fs.readFile(DB_FILE, "utf8")) as Database;
    } catch (e: unknown) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
      db = buildSeed(LOCAL_USER_ID, true);
      await persist(db);
    }
    g.__wardrobeDb = db;
    return db;
  })().finally(() => {
    g.__wardrobeLoading = undefined;
  });
  return g.__wardrobeLoading;
}

async function persist(db: Database) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DB_FILE}.${process.pid}.${nanoid(6)}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 1));
  await fs.rename(tmp, DB_FILE);
}

/** Run a mutation with exclusive access, then persist. */
function mutate<T>(fn: (db: Database) => T | Promise<T>): Promise<T> {
  const run = async () => {
    const db = await load();
    const snapshot = JSON.stringify(db);
    try {
      const result = await fn(db);
      await persist(db);
      return result;
    } catch (e) {
      g.__wardrobeDb = JSON.parse(snapshot); // roll back in-memory state
      throw e;
    }
  };
  const p = (g.__wardrobeQueue ?? Promise.resolve()).then(run, run);
  g.__wardrobeQueue = p.catch(() => undefined);
  return p;
}

export const LOCAL_USER_ID = "local-user";

function withComponents(db: Database, outfitId: Id): OutfitComponent[] {
  return db.outfitComponents.filter((c) => c.outfitId === outfitId).sort((a, b) => a.position - b.position);
}

function defaultPrefs(userId: Id): StylingPreferences {
  return {
    userId,
    weights: { ...DEFAULT_WEIGHTS },
    favoriteColors: [],
    avoidColors: [],
    preferredStyles: [],
    temperatureUnit: "F",
    repeatWindowDays: 7,
    includePlaceholders: true,
    updatedAt: now(),
  };
}

export class LocalJsonRepository implements WardrobeRepository {
  async listItems(userId: Id) {
    const db = await load();
    return db.items.filter((i) => i.userId === userId);
  }
  async getItem(userId: Id, itemId: Id) {
    const db = await load();
    return db.items.find((i) => i.userId === userId && i.id === itemId) ?? null;
  }
  createItem(userId: Id, input: ItemCreate) {
    return mutate((db) => {
      const { source, ...rest } = input;
      const item: ClothingItem = {
        ...rest,
        secondaryColor: rest.secondaryColor ?? null,
        brand: rest.brand ?? null,
        purchasePrice: rest.purchasePrice ?? null,
        purchaseDate: rest.purchaseDate ?? null,
        notes: rest.notes ?? null,
        imageUrl: rest.imageUrl ?? null,
        wearCount: rest.wearCount ?? 0,
        favorite: rest.favorite ?? false,
        unavailable: rest.unavailable ?? false,
        id: id("itm"),
        userId,
        source: source ?? "user",
        attributeSource: "manual",
        createdAt: now(),
        updatedAt: now(),
      };
      db.items.push(item);
      return item;
    });
  }
  updateItem(userId: Id, itemId: Id, input: ItemInput) {
    return mutate((db) => {
      const idx = db.items.findIndex((i) => i.userId === userId && i.id === itemId);
      if (idx < 0) return null;
      const prev = db.items[idx];
      // Editing a placeholder means the user is making it theirs.
      const source = prev.source === "placeholder" && input.imageUrl && input.imageUrl !== prev.imageUrl ? "user" : prev.source;
      db.items[idx] = { ...prev, ...input, source, updatedAt: now() };
      return db.items[idx];
    });
  }
  deleteItem(userId: Id, itemId: Id) {
    return mutate((db) => {
      const item = db.items.find((i) => i.userId === userId && i.id === itemId);
      if (!item) return { deleted: false, imageUrl: null };
      db.items = db.items.filter((i) => i !== item);
      // Remove the item from outfits; drop outfits left empty.
      const affected = new Set(db.outfitComponents.filter((c) => c.itemId === itemId).map((c) => c.outfitId));
      db.outfitComponents = db.outfitComponents.filter((c) => c.itemId !== itemId);
      for (const oid of affected) {
        if (!db.outfitComponents.some((c) => c.outfitId === oid)) db.outfits = db.outfits.filter((o) => o.id !== oid);
        else {
          const o = db.outfits.find((x) => x.id === oid);
          if (o) {
            o.compatibilityScore = null; // stale; recomputed on next view/edit
            o.scoreBreakdown = null;
          }
        }
      }
      for (const w of db.wearEvents) if (w.userId === userId) w.itemIds = w.itemIds.filter((x) => x !== itemId);
      return { deleted: true, imageUrl: item.imageUrl };
    });
  }

  async listOutfits(userId: Id): Promise<OutfitWithItems[]> {
    const db = await load();
    return db.outfits.filter((o) => o.userId === userId).map((o) => ({ ...o, components: withComponents(db, o.id) }));
  }
  async getOutfit(userId: Id, outfitId: Id) {
    const db = await load();
    const o = db.outfits.find((x) => x.userId === userId && x.id === outfitId);
    return o ? { ...o, components: withComponents(db, o.id) } : null;
  }
  createOutfit(userId: Id, input: OutfitWrite) {
    return mutate((db) => {
      const owned = new Set(db.items.filter((i) => i.userId === userId).map((i) => i.id));
      for (const c of input.components) if (!owned.has(c.itemId)) throw new RepoError(400, "Outfit references an item you don't own");
      const { components, ...rest } = input;
      const o = { ...rest, id: id("out"), userId, createdAt: now(), updatedAt: now() };
      db.outfits.push(o);
      components.forEach((c, position) => db.outfitComponents.push({ id: id("cmp"), outfitId: o.id, itemId: c.itemId, slot: c.slot, position }));
      return { ...o, components: withComponents(db, o.id) };
    });
  }
  updateOutfit(userId: Id, outfitId: Id, input: Partial<OutfitWrite>) {
    return mutate((db) => {
      const o = db.outfits.find((x) => x.userId === userId && x.id === outfitId);
      if (!o) return null;
      const { components, ...rest } = input;
      Object.assign(o, rest, { updatedAt: now() });
      if (components) {
        const owned = new Set(db.items.filter((i) => i.userId === userId).map((i) => i.id));
        for (const c of components) if (!owned.has(c.itemId)) throw new RepoError(400, "Outfit references an item you don't own");
        db.outfitComponents = db.outfitComponents.filter((c) => c.outfitId !== outfitId);
        components.forEach((c, position) => db.outfitComponents.push({ id: id("cmp"), outfitId, itemId: c.itemId, slot: c.slot, position }));
      }
      return { ...o, components: withComponents(db, o.id) };
    });
  }
  deleteOutfit(userId: Id, outfitId: Id) {
    return mutate((db) => {
      const before = db.outfits.length;
      db.outfits = db.outfits.filter((o) => !(o.userId === userId && o.id === outfitId));
      if (db.outfits.length === before) return false;
      db.outfitComponents = db.outfitComponents.filter((c) => c.outfitId !== outfitId);
      for (const w of db.wearEvents) if (w.outfitId === outfitId) w.outfitId = null;
      return true;
    });
  }

  async listWear(userId: Id) {
    const db = await load();
    return db.wearEvents.filter((w) => w.userId === userId);
  }
  recordWear(userId: Id, input: { wornOn: string; outfitId: Id | null; itemIds: Id[] }) {
    return mutate((db) => {
      const ids = [...new Set(input.itemIds)];
      for (const iid of ids) {
        const it = db.items.find((i) => i.userId === userId && i.id === iid);
        if (!it) throw new RepoError(400, "Unknown item in wear event");
        it.wearCount += 1;
        it.updatedAt = now();
      }
      const ev: WearEvent = { id: id("wear"), userId, wornOn: input.wornOn, outfitId: input.outfitId, itemIds: ids, createdAt: now() };
      db.wearEvents.push(ev);
      return ev;
    });
  }
  deleteWear(userId: Id, wearId: Id) {
    return mutate((db) => {
      const ev = db.wearEvents.find((w) => w.userId === userId && w.id === wearId);
      if (!ev) return false;
      for (const iid of ev.itemIds) {
        const it = db.items.find((i) => i.userId === userId && i.id === iid);
        if (it) it.wearCount = Math.max(0, it.wearCount - 1);
      }
      db.wearEvents = db.wearEvents.filter((w) => w !== ev);
      return true;
    });
  }

  async listWishlist(userId: Id) {
    const db = await load();
    return db.wishlist.filter((w) => w.userId === userId);
  }
  createWishlist(userId: Id, input: Omit<WishlistItem, "id" | "userId" | "createdAt" | "status" | "purchasedAt">) {
    return mutate((db) => {
      const w: WishlistItem = { ...input, id: id("wish"), userId, status: "wanted", createdAt: now(), purchasedAt: null };
      db.wishlist.push(w);
      return w;
    });
  }
  updateWishlist(userId: Id, wishId: Id, patch: Partial<Pick<WishlistItem, "status" | "priority" | "notes">>) {
    return mutate((db) => {
      const w = db.wishlist.find((x) => x.userId === userId && x.id === wishId);
      if (!w) return null;
      Object.assign(w, patch);
      if (patch.status === "purchased" && !w.purchasedAt) w.purchasedAt = now();
      if (patch.status === "wanted") w.purchasedAt = null;
      return w;
    });
  }
  deleteWishlist(userId: Id, wishId: Id) {
    return mutate((db) => {
      const before = db.wishlist.length;
      db.wishlist = db.wishlist.filter((w) => !(w.userId === userId && w.id === wishId));
      return db.wishlist.length < before;
    });
  }

  async getPreferences(userId: Id) {
    const db = await load();
    return { ...defaultPrefs(userId), ...(db.preferences.find((p) => p.userId === userId) ?? {}) };
  }
  updatePreferences(userId: Id, patch: Partial<Omit<StylingPreferences, "userId" | "updatedAt">>) {
    return mutate((db) => {
      const idx = db.preferences.findIndex((p) => p.userId === userId);
      const base = idx >= 0 ? db.preferences[idx] : defaultPrefs(userId);
      const next = { ...base, ...patch, userId, updatedAt: now() };
      if (idx >= 0) db.preferences[idx] = next;
      else db.preferences.push(next);
      return next;
    });
  }

  restoreSamples(userId: Id) {
    return mutate((db) => {
      const seed = buildSeed(userId, false);
      const have = new Set(db.items.map((i) => i.id));
      for (const it of seed.items) if (!have.has(it.id)) db.items.push(it);
      const haveO = new Set(db.outfits.map((o) => o.id));
      for (const o of seed.outfits) {
        const seedComps = seed.outfitComponents.filter((c) => c.outfitId === o.id);
        if (!haveO.has(o.id)) {
          db.outfits.push(o);
          db.outfitComponents.push(...seedComps);
          continue;
        }
        // Sample outfit still exists but may have lost placeholder pieces: re-attach them.
        const present = new Set(db.outfitComponents.filter((c) => c.outfitId === o.id).map((c) => c.itemId));
        for (const c of seedComps) if (!present.has(c.itemId)) db.outfitComponents.push({ ...c, id: id("cmp") });
      }
    });
  }
  removePlaceholders(userId: Id) {
    return mutate((db) => {
      const ids = new Set(db.items.filter((i) => i.userId === userId && i.source === "placeholder").map((i) => i.id));
      db.items = db.items.filter((i) => !ids.has(i.id));
      const affected = new Set(db.outfitComponents.filter((c) => ids.has(c.itemId)).map((c) => c.outfitId));
      db.outfitComponents = db.outfitComponents.filter((c) => !ids.has(c.itemId));
      for (const oid of affected) {
        if (!db.outfitComponents.some((c) => c.outfitId === oid)) db.outfits = db.outfits.filter((o) => o.id !== oid);
        else {
          const o = db.outfits.find((x) => x.id === oid);
          if (o) Object.assign(o, { compatibilityScore: null, scoreBreakdown: null });
        }
      }
      for (const w of db.wearEvents) w.itemIds = w.itemIds.filter((x) => !ids.has(x));
      return ids.size;
    });
  }
  removeSampleOutfits(userId: Id) {
    return mutate((db) => {
      const ids = new Set(db.outfits.filter((o) => o.userId === userId && o.source === "sample").map((o) => o.id));
      db.outfits = db.outfits.filter((o) => !ids.has(o.id));
      db.outfitComponents = db.outfitComponents.filter((c) => !ids.has(c.outfitId));
      return ids.size;
    });
  }
  clearAll(userId: Id) {
    return mutate((db) => {
      const imageUrls = db.items.filter((i) => i.userId === userId && i.imageUrl).map((i) => i.imageUrl!);
      const outfitIds = new Set(db.outfits.filter((o) => o.userId === userId).map((o) => o.id));
      db.items = db.items.filter((i) => i.userId !== userId);
      db.outfits = db.outfits.filter((o) => o.userId !== userId);
      db.outfitComponents = db.outfitComponents.filter((c) => !outfitIds.has(c.outfitId));
      db.wearEvents = db.wearEvents.filter((w) => w.userId !== userId);
      db.wishlist = db.wishlist.filter((w) => w.userId !== userId);
      return { imageUrls };
    });
  }
  async exportAll(userId: Id) {
    const db = await load();
    const outfits = db.outfits.filter((o) => o.userId === userId);
    const ids = new Set(outfits.map((o) => o.id));
    return {
      version: db.version,
      items: db.items.filter((i) => i.userId === userId),
      outfits,
      outfitComponents: db.outfitComponents.filter((c) => ids.has(c.outfitId)),
      wearEvents: db.wearEvents.filter((w) => w.userId === userId),
      wishlist: db.wishlist.filter((w) => w.userId === userId),
      preferences: db.preferences.filter((p) => p.userId === userId),
    };
  }
}

export class RepoError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
