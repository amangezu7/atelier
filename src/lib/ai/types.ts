/**
 * Extension points for future AI features. NOTHING here is implemented in V0
 * and nothing in the app calls these yet — they document the intended seams.
 *
 * Implementations must run server-side (API routes) so model API keys never
 * reach the browser, and every AI-produced attribute must stay user-editable
 * (ClothingItem.attributeSource = "ai" until the user edits it).
 */
import type { ClothingItem } from "@/lib/domain/models";
import type { OutfitScorer } from "@/lib/engine/types";

/** Photo → suggested attributes (vision model). */
export interface AttributeExtractor {
  extract(image: Buffer, mimeType: string): Promise<Partial<Pick<ClothingItem, "name" | "category" | "subcategory" | "primaryColor" | "secondaryColor" | "pattern" | "material" | "fit" | "formality" | "seasons" | "brand">> & { confidence: number }>;
}

/** Photo → photo with background removed. */
export interface BackgroundRemover {
  removeBackground(image: Buffer): Promise<Buffer>;
}

/**
 * An AI stylist can either replace the rule-based scorer (same OutfitScorer
 * contract, kind: "ai") or re-rank/explain the rule-based candidates.
 */
export interface StylistProvider extends OutfitScorer {
  explain?(itemIds: string[], context: Record<string, unknown>): Promise<string>;
}
