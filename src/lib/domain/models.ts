/**
 * Core data models. These mirror the SQL schema in supabase/schema.sql
 * (camelCase here, snake_case in Postgres). Every user-owned record carries
 * a userId so the app can serve many users with row-level isolation.
 */
import type { Category, Fit, OccasionId, Season, Slot, StyleId } from "./taxonomy";

export type Id = string;

export interface User {
  id: Id;
  email: string | null;
  displayName: string;
  createdAt: string;
}

/** Where an item came from. "placeholder" = illustrated stand-in, not owned. */
export type ItemSource = "user" | "sample-photo" | "placeholder";

export interface ClothingItem {
  id: Id;
  userId: Id;
  name: string;
  category: Category;
  subcategory: string;
  primaryColor: string;
  secondaryColor: string | null;
  pattern: string;
  material: string;
  fit: Fit;
  /** 1 lounge .. 5 formal */
  formality: number;
  seasons: Season[];
  occasions: OccasionId[];
  brand: string | null;
  purchasePrice: number | null;
  purchaseDate: string | null; // YYYY-MM-DD
  wearCount: number;
  notes: string | null;
  favorite: boolean;
  unavailable: boolean;
  imageUrl: string | null;
  source: ItemSource;
  /** "manual" today; "ai" once vision extraction exists (always user-editable). */
  attributeSource: "manual" | "ai";
  createdAt: string;
  updatedAt: string;
}

export interface ScoreBreakdown {
  color: number;
  fit: number;
  formality: number;
  material: number;
  season: number;
}

export interface Outfit {
  id: Id;
  userId: Id;
  name: string;
  occasion: OccasionId | null;
  seasons: Season[];
  rating: number; // 0 = unrated, 1..5
  favorite: boolean;
  compatibilityScore: number | null;
  scoreBreakdown: ScoreBreakdown | null;
  notes: string | null;
  source: "manual" | "generated" | "sample";
  createdAt: string;
  updatedAt: string;
}

export interface OutfitComponent {
  id: Id;
  outfitId: Id;
  itemId: Id;
  slot: Slot;
  position: number;
}

/** An outfit with its components resolved — what the API returns. */
export interface OutfitWithItems extends Outfit {
  components: OutfitComponent[];
}

export interface WearEvent {
  id: Id;
  userId: Id;
  wornOn: string; // YYYY-MM-DD
  outfitId: Id | null;
  itemIds: Id[];
  createdAt: string;
}

export interface WishlistItem {
  id: Id;
  userId: Id;
  title: string;
  category: Category;
  subcategory: string;
  color: string;
  fit: Fit;
  reason: string | null;
  priceLow: number | null;
  priceHigh: number | null;
  priority: "high" | "medium" | "low";
  status: "wanted" | "purchased";
  notes: string | null;
  /** id of the gap-analysis recommendation it came from, if any */
  recommendationKey: string | null;
  createdAt: string;
  purchasedAt: string | null;
}

export interface EngineWeights {
  color: number;
  fit: number;
  formality: number;
  material: number;
  season: number;
}

export const DEFAULT_WEIGHTS: EngineWeights = { color: 30, fit: 25, formality: 20, material: 15, season: 10 };

export interface StylingPreferences {
  userId: Id;
  weights: EngineWeights;
  favoriteColors: string[];
  avoidColors: string[];
  preferredStyles: StyleId[];
  temperatureUnit: "F" | "C";
  /** items worn within this many days are de-prioritised by Dress Me */
  repeatWindowDays: number;
  /** include illustrated placeholder items in recommendations */
  includePlaceholders: boolean;
  updatedAt: string;
}

export interface Database {
  version: number;
  users: User[];
  items: ClothingItem[];
  outfits: Outfit[];
  outfitComponents: OutfitComponent[];
  wearEvents: WearEvent[];
  wishlist: WishlistItem[];
  preferences: StylingPreferences[];
}
