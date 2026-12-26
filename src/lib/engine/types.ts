import type { ClothingItem, EngineWeights, ScoreBreakdown } from "@/lib/domain/models";
import type { OccasionId, Season, Slot, StyleId } from "@/lib/domain/taxonomy";

/** The subset of a clothing item the engine reasons about. */
export type EngineItem = Pick<
  ClothingItem,
  | "id"
  | "name"
  | "category"
  | "subcategory"
  | "primaryColor"
  | "secondaryColor"
  | "pattern"
  | "material"
  | "fit"
  | "formality"
  | "seasons"
  | "occasions"
  | "favorite"
  | "unavailable"
  | "wearCount"
  | "source"
> & { /** true for hypothetical items used by gap analysis */ virtual?: boolean };

export interface Piece {
  item: EngineItem;
  slot: Slot;
}

export interface StyleContext {
  occasion?: OccasionId | null;
  targetFormality?: number | null;
  season?: Season | null;
  temperatureF?: number | null;
  style?: StyleId | null;
}

export type Dimension = keyof ScoreBreakdown;

export interface ScoreNote {
  dimension: Dimension;
  text: string;
  /** positive = reason it works, negative = caution */
  impact: number;
}

export interface ScoreResult {
  /** 0-100 weighted compatibility estimate */
  total: number;
  breakdown: ScoreBreakdown;
  notes: ScoreNote[];
  /** missing a top, bottom or shoes */
  incomplete: string[];
}

export interface GeneratedOutfit {
  key: string;
  components: { itemId: string; slot: Slot }[];
  score: ScoreResult;
  /** ranking score (compatibility + preference adjustments); not shown as "the score" */
  rank: number;
  explanation: string;
}

/**
 * Anything that can score an outfit. The rule-based scorer implements this
 * today; a future AI stylist can implement the same contract.
 */
export interface OutfitScorer {
  readonly kind: "rule-based" | "ai";
  score(pieces: Piece[], ctx: StyleContext, weights: EngineWeights): ScoreResult;
}
