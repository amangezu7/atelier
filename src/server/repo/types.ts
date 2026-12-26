/**
 * Storage contract. API routes only talk to this interface, so swapping the
 * local JSON store for Supabase/Postgres means writing one new class.
 * Every method is scoped by userId — implementations must never return rows
 * belonging to another user.
 */
import type {
  ClothingItem,
  Database,
  Id,
  OutfitWithItems,
  ScoreBreakdown,
  StylingPreferences,
  WearEvent,
  WishlistItem,
} from "@/lib/domain/models";
import type { ItemInput, OutfitInput } from "@/lib/domain/validation";

export type ItemCreate = ItemInput & { source?: ClothingItem["source"] };
export type OutfitWrite = OutfitInput & { compatibilityScore: number | null; scoreBreakdown: ScoreBreakdown | null };

export interface WardrobeRepository {
  listItems(userId: Id): Promise<ClothingItem[]>;
  getItem(userId: Id, id: Id): Promise<ClothingItem | null>;
  createItem(userId: Id, input: ItemCreate): Promise<ClothingItem>;
  updateItem(userId: Id, id: Id, input: ItemInput): Promise<ClothingItem | null>;
  deleteItem(userId: Id, id: Id): Promise<{ deleted: boolean; imageUrl: string | null }>;

  listOutfits(userId: Id): Promise<OutfitWithItems[]>;
  getOutfit(userId: Id, id: Id): Promise<OutfitWithItems | null>;
  createOutfit(userId: Id, input: OutfitWrite): Promise<OutfitWithItems>;
  updateOutfit(userId: Id, id: Id, input: Partial<OutfitWrite>): Promise<OutfitWithItems | null>;
  deleteOutfit(userId: Id, id: Id): Promise<boolean>;

  listWear(userId: Id): Promise<WearEvent[]>;
  /** Records a wear event and increments each item's wearCount. */
  recordWear(userId: Id, input: { wornOn: string; outfitId: Id | null; itemIds: Id[] }): Promise<WearEvent>;
  /** Removes a wear event and decrements wearCounts. */
  deleteWear(userId: Id, id: Id): Promise<boolean>;

  listWishlist(userId: Id): Promise<WishlistItem[]>;
  createWishlist(userId: Id, input: Omit<WishlistItem, "id" | "userId" | "createdAt" | "status" | "purchasedAt">): Promise<WishlistItem>;
  updateWishlist(userId: Id, id: Id, patch: Partial<Pick<WishlistItem, "status" | "priority" | "notes">>): Promise<WishlistItem | null>;
  deleteWishlist(userId: Id, id: Id): Promise<boolean>;

  getPreferences(userId: Id): Promise<StylingPreferences>;
  updatePreferences(userId: Id, patch: Partial<Omit<StylingPreferences, "userId" | "updatedAt">>): Promise<StylingPreferences>;

  /** Data management */
  restoreSamples(userId: Id): Promise<void>;
  removePlaceholders(userId: Id): Promise<number>;
  removeSampleOutfits(userId: Id): Promise<number>;
  clearAll(userId: Id): Promise<{ imageUrls: string[] }>;
  exportAll(userId: Id): Promise<Partial<Database>>;
}
