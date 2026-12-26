/** Zod schemas for every write that crosses the API boundary. */
import { z } from "zod";
import { CATEGORIES, COLOR_BY_ID, FITS, MATERIAL_BY_ID, OCCASIONS, PATTERN_WEIGHT, SEASONS, SLOTS, STYLES, SUBCATEGORY_BY_ID, type OccasionId, type StyleId } from "./taxonomy";

const occasionIds = OCCASIONS.map((o) => o.id) as [OccasionId, ...OccasionId[]];
const styleIds = STYLES.map((s) => s.id) as [StyleId, ...StyleId[]];

const colorId = z.string().refine((v) => v in COLOR_BY_ID, "Unknown color");
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
const imageUrl = z
  .string()
  .max(500)
  .refine((v) => v.startsWith("/api/images/") || v.startsWith("/seed/"), "Images must be uploaded through the app");

export const itemInputSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(120),
    category: z.enum(CATEGORIES),
    subcategory: z.string(),
    primaryColor: colorId,
    secondaryColor: colorId.nullable().optional().default(null),
    pattern: z.string().refine((v) => v in PATTERN_WEIGHT, "Unknown pattern"),
    material: z.string().refine((v) => v in MATERIAL_BY_ID, "Unknown material"),
    fit: z.enum(FITS),
    formality: z.number().int().min(1).max(5),
    seasons: z.array(z.enum(SEASONS)).max(4),
    occasions: z.array(z.enum(occasionIds)).max(OCCASIONS.length),
    brand: z.string().trim().max(80).nullable().optional().default(null),
    purchasePrice: z.number().min(0).max(1_000_000).nullable().optional().default(null),
    purchaseDate: dateStr.nullable().optional().default(null),
    wearCount: z.number().int().min(0).max(100_000).optional().default(0),
    notes: z.string().max(2000).nullable().optional().default(null),
    favorite: z.boolean().optional().default(false),
    unavailable: z.boolean().optional().default(false),
    imageUrl: imageUrl.nullable().optional().default(null),
  })
  .superRefine((v, ctx) => {
    const meta = SUBCATEGORY_BY_ID[v.subcategory];
    if (!meta || meta.category !== v.category) {
      ctx.addIssue({ code: "custom", path: ["subcategory"], message: "Subcategory does not belong to this category" });
    }
  });

export type ItemInput = z.infer<typeof itemInputSchema>;

/** PATCH accepts any subset; we merge then re-validate the whole item. */
export const itemPatchSchema = z.record(z.string(), z.unknown());

export const componentSchema = z.object({
  itemId: z.string().min(1),
  slot: z.enum(SLOTS),
});

export const outfitInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  occasion: z.enum(occasionIds).nullable().optional().default(null),
  seasons: z.array(z.enum(SEASONS)).max(4).optional().default([]),
  rating: z.number().int().min(0).max(5).optional().default(0),
  favorite: z.boolean().optional().default(false),
  notes: z.string().max(2000).nullable().optional().default(null),
  source: z.enum(["manual", "generated", "sample"]).optional().default("manual"),
  components: z.array(componentSchema).min(1, "Add at least one item").max(12),
});
export type OutfitInput = z.infer<typeof outfitInputSchema>;

export const outfitPatchSchema = outfitInputSchema.partial();

export const wearSchema = z.object({ wornOn: dateStr.optional() });

export const generateSchema = z.object({
  occasion: z.enum(occasionIds).nullable().optional(),
  targetFormality: z.number().min(1).max(5).nullable().optional(),
  season: z.enum(SEASONS).nullable().optional(),
  temperatureF: z.number().min(-40).max(130).nullable().optional(),
  style: z.enum(styleIds).nullable().optional(),
  locked: z.array(componentSchema).max(8).optional().default([]),
  excludeItemIds: z.array(z.string()).optional().default([]),
  count: z.number().int().min(1).max(12).optional().default(6),
});
export type GenerateInput = z.infer<typeof generateSchema>;

export const scoreSchema = z.object({
  components: z.array(componentSchema).min(1).max(12),
  occasion: z.enum(occasionIds).nullable().optional(),
  season: z.enum(SEASONS).nullable().optional(),
});

export const dressMeSchema = z.object({
  destination: z.string().max(200).optional().default(""),
  occasion: z.enum(occasionIds).nullable().optional(),
  targetFormality: z.number().min(1).max(5).nullable().optional(),
  season: z.enum(SEASONS).nullable().optional(),
  temperatureF: z.number().min(-40).max(130).nullable().optional(),
  preferredItemId: z.string().nullable().optional(),
  style: z.enum(styleIds).nullable().optional(),
});
export type DressMeInput = z.infer<typeof dressMeSchema>;

export const wishlistInputSchema = z.object({
  title: z.string().trim().min(1).max(120),
  category: z.enum(CATEGORIES),
  subcategory: z.string(),
  color: colorId,
  fit: z.enum(FITS),
  reason: z.string().max(1000).nullable().optional().default(null),
  priceLow: z.number().min(0).nullable().optional().default(null),
  priceHigh: z.number().min(0).nullable().optional().default(null),
  priority: z.enum(["high", "medium", "low"]).optional().default("medium"),
  notes: z.string().max(1000).nullable().optional().default(null),
  recommendationKey: z.string().max(120).nullable().optional().default(null),
});

export const wishlistPatchSchema = z.object({
  status: z.enum(["wanted", "purchased"]).optional(),
  priority: z.enum(["high", "medium", "low"]).optional(),
  notes: z.string().max(1000).nullable().optional(),
});

const weight = z.number().min(0).max(100);
export const preferencesSchema = z.object({
  weights: z.object({ color: weight, fit: weight, formality: weight, material: weight, season: weight }).optional(),
  favoriteColors: z.array(colorId).max(30).optional(),
  avoidColors: z.array(colorId).max(30).optional(),
  preferredStyles: z.array(z.enum(styleIds)).max(STYLES.length).optional(),
  temperatureUnit: z.enum(["F", "C"]).optional(),
  repeatWindowDays: z.number().int().min(0).max(60).optional(),
  includePlaceholders: z.boolean().optional(),
});

export const adminSchema = z.object({
  action: z.enum(["restore-samples", "remove-placeholders", "remove-sample-outfits", "clear-all"]),
});
