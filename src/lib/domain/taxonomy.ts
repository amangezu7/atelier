/**
 * Wardrobe taxonomy: categories, subcategories, colors, materials, occasions.
 * Everything the styling engine "knows" about garments is derived from these
 * tables, so extending the app usually means adding a row here.
 */

export const CATEGORIES = ["tops", "bottoms", "shoes", "outerwear", "accessories"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  tops: "Tops",
  bottoms: "Bottoms",
  shoes: "Shoes",
  outerwear: "Outerwear",
  accessories: "Accessories",
};

/** base = worn against the skin, mid = sweater-weight layer, outer = coat/jacket */
export type LayerRole = "base" | "mid" | "outer" | "none";

export interface SubcategoryMeta {
  id: string;
  label: string;
  category: Category;
  layer: LayerRole;
  /** mid layers that also work on their own (hoodie, sweatshirt) */
  standalone?: boolean;
  /** 1 (lounge) .. 5 (formal) — default formality when creating an item */
  formality: number;
  /** 0 (none) .. 5 (heavy coat). Used for temperature checks. */
  warmth: number;
  collared?: boolean;
}

const S = (m: SubcategoryMeta) => m;

export const SUBCATEGORIES: SubcategoryMeta[] = [
  // Tops
  S({ id: "t-shirt", label: "T-shirt", category: "tops", layer: "base", formality: 2, warmth: 1 }),
  S({ id: "graphic-tee", label: "Graphic tee", category: "tops", layer: "base", formality: 1, warmth: 1 }),
  S({ id: "tank", label: "Tank top", category: "tops", layer: "base", formality: 1, warmth: 0 }),
  S({ id: "polo", label: "Polo", category: "tops", layer: "base", formality: 3, warmth: 1, collared: true }),
  S({ id: "knit-polo", label: "Knit polo", category: "tops", layer: "base", formality: 3, warmth: 1, collared: true }),
  S({ id: "henley", label: "Henley", category: "tops", layer: "base", formality: 2, warmth: 2 }),
  S({ id: "short-sleeve-shirt", label: "Short-sleeve shirt", category: "tops", layer: "base", formality: 3, warmth: 1, collared: true }),
  S({ id: "camp-shirt", label: "Camp-collar shirt", category: "tops", layer: "base", formality: 2, warmth: 1, collared: true }),
  S({ id: "casual-shirt", label: "Casual shirt", category: "tops", layer: "base", formality: 3, warmth: 2, collared: true }),
  S({ id: "dress-shirt", label: "Dress shirt", category: "tops", layer: "base", formality: 4, warmth: 2, collared: true }),
  S({ id: "sweater", label: "Sweater", category: "tops", layer: "mid", standalone: true, formality: 3, warmth: 3 }),
  S({ id: "quarter-zip", label: "Quarter-zip", category: "tops", layer: "mid", standalone: true, formality: 3, warmth: 3 }),
  S({ id: "cardigan", label: "Cardigan", category: "tops", layer: "mid", formality: 3, warmth: 3 }),
  S({ id: "hoodie", label: "Hoodie", category: "tops", layer: "mid", standalone: true, formality: 1, warmth: 3 }),
  S({ id: "sweatshirt", label: "Sweatshirt", category: "tops", layer: "mid", standalone: true, formality: 2, warmth: 3 }),
  S({ id: "overshirt", label: "Overshirt", category: "tops", layer: "mid", standalone: true, formality: 2, warmth: 2, collared: true }),
  // Bottoms
  S({ id: "jeans", label: "Jeans", category: "bottoms", layer: "none", formality: 2, warmth: 2 }),
  S({ id: "chinos", label: "Chinos", category: "bottoms", layer: "none", formality: 3, warmth: 2 }),
  S({ id: "dress-trousers", label: "Dress trousers", category: "bottoms", layer: "none", formality: 4, warmth: 2 }),
  S({ id: "linen-trousers", label: "Linen trousers", category: "bottoms", layer: "none", formality: 3, warmth: 1 }),
  S({ id: "cargo-pants", label: "Cargo pants", category: "bottoms", layer: "none", formality: 1, warmth: 2 }),
  S({ id: "joggers", label: "Joggers", category: "bottoms", layer: "none", formality: 1, warmth: 2 }),
  S({ id: "shorts", label: "Shorts", category: "bottoms", layer: "none", formality: 1, warmth: 0 }),
  // Shoes
  S({ id: "sneakers", label: "Sneakers", category: "shoes", layer: "none", formality: 2, warmth: 1 }),
  S({ id: "running-shoes", label: "Running shoes", category: "shoes", layer: "none", formality: 1, warmth: 1 }),
  S({ id: "loafers", label: "Loafers", category: "shoes", layer: "none", formality: 4, warmth: 1 }),
  S({ id: "derbies", label: "Derbies / Oxfords", category: "shoes", layer: "none", formality: 5, warmth: 1 }),
  S({ id: "chelsea-boots", label: "Chelsea boots", category: "shoes", layer: "none", formality: 3, warmth: 2 }),
  S({ id: "boots", label: "Work / lace-up boots", category: "shoes", layer: "none", formality: 2, warmth: 2 }),
  S({ id: "sandals", label: "Sandals / slides", category: "shoes", layer: "none", formality: 1, warmth: 0 }),
  // Outerwear
  S({ id: "blazer", label: "Blazer", category: "outerwear", layer: "outer", formality: 4, warmth: 2 }),
  S({ id: "suit-jacket", label: "Suit jacket", category: "outerwear", layer: "outer", formality: 5, warmth: 2 }),
  S({ id: "overcoat", label: "Overcoat", category: "outerwear", layer: "outer", formality: 4, warmth: 5 }),
  S({ id: "bomber", label: "Bomber jacket", category: "outerwear", layer: "outer", formality: 2, warmth: 3 }),
  S({ id: "denim-jacket", label: "Denim jacket", category: "outerwear", layer: "outer", formality: 2, warmth: 3 }),
  S({ id: "leather-jacket", label: "Leather jacket", category: "outerwear", layer: "outer", formality: 3, warmth: 3 }),
  S({ id: "chore-coat", label: "Chore / field jacket", category: "outerwear", layer: "outer", formality: 2, warmth: 3 }),
  S({ id: "puffer", label: "Puffer", category: "outerwear", layer: "outer", formality: 1, warmth: 5 }),
  S({ id: "rain-jacket", label: "Rain shell", category: "outerwear", layer: "outer", formality: 1, warmth: 2 }),
  // Accessories
  S({ id: "belt", label: "Belt", category: "accessories", layer: "none", formality: 3, warmth: 0 }),
  S({ id: "watch", label: "Watch", category: "accessories", layer: "none", formality: 3, warmth: 0 }),
  S({ id: "sunglasses", label: "Sunglasses", category: "accessories", layer: "none", formality: 2, warmth: 0 }),
  S({ id: "hat", label: "Hat / cap", category: "accessories", layer: "none", formality: 1, warmth: 1 }),
  S({ id: "scarf", label: "Scarf", category: "accessories", layer: "none", formality: 3, warmth: 1 }),
  S({ id: "bag", label: "Bag", category: "accessories", layer: "none", formality: 3, warmth: 0 }),
  S({ id: "tie", label: "Tie", category: "accessories", layer: "none", formality: 5, warmth: 0 }),
];

export const SUBCATEGORY_BY_ID: Record<string, SubcategoryMeta> = Object.fromEntries(
  SUBCATEGORIES.map((s) => [s.id, s]),
);

export const subcategoriesFor = (c: Category) => SUBCATEGORIES.filter((s) => s.category === c);

// ---------------------------------------------------------------- Colors

export type ColorRole = "neutral" | "earth" | "accent";

export interface ColorMeta {
  id: string;
  label: string;
  hex: string;
  /** hue 0-360, lightness 0-100, saturation 0-100 */
  h: number;
  l: number;
  s: number;
  role: ColorRole;
  /** colors in the same family read as tonal / monochromatic together */
  family: string;
}

const C = (id: string, label: string, hex: string, h: number, s: number, l: number, role: ColorRole, family: string): ColorMeta => ({
  id, label, hex, h, s, l, role, family,
});

export const COLORS: ColorMeta[] = [
  C("black", "Black", "#141414", 0, 0, 8, "neutral", "black"),
  C("charcoal", "Charcoal", "#3b3b3d", 0, 0, 24, "neutral", "grey"),
  C("grey", "Grey", "#8d8d8d", 0, 0, 55, "neutral", "grey"),
  C("light-grey", "Light grey", "#c9c9c7", 0, 0, 79, "neutral", "grey"),
  C("white", "White", "#f7f7f4", 0, 0, 97, "neutral", "white"),
  C("cream", "Cream / off-white", "#efe7d6", 40, 45, 89, "neutral", "white"),
  C("navy", "Navy", "#1f2a44", 222, 37, 19, "neutral", "blue"),
  C("indigo", "Indigo denim", "#2e3c5e", 222, 34, 27, "neutral", "blue"),
  C("light-blue", "Light blue", "#a9c4e4", 212, 55, 78, "accent", "blue"),
  C("blue", "Blue", "#2f5d9e", 215, 54, 40, "accent", "blue"),
  C("beige", "Beige", "#d9c9ab", 39, 39, 76, "earth", "brown"),
  C("khaki", "Khaki", "#c2ad86", 39, 34, 64, "earth", "brown"),
  C("taupe", "Taupe", "#a39684", 35, 13, 58, "earth", "brown"),
  C("tan", "Tan / camel", "#b58a5a", 31, 38, 53, "earth", "brown"),
  C("brown", "Brown", "#5a3b2a", 22, 37, 26, "earth", "brown"),
  C("olive", "Olive", "#59603b", 70, 24, 30, "earth", "green"),
  C("sage", "Sage / mint", "#a9c2b0", 137, 16, 71, "accent", "green"),
  C("green", "Green", "#2f5a3c", 138, 31, 27, "accent", "green"),
  C("burgundy", "Burgundy", "#6b1f2c", 350, 55, 27, "accent", "red"),
  C("red", "Red", "#b3261e", 3, 71, 41, "accent", "red"),
  C("rust", "Rust / orange", "#b5562b", 19, 62, 44, "accent", "orange"),
  C("mustard", "Mustard / yellow", "#c9a227", 46, 68, 47, "accent", "yellow"),
  C("pink", "Pink", "#e2a7b4", 347, 54, 77, "accent", "red"),
  C("purple", "Purple", "#5d3f7a", 270, 32, 36, "accent", "purple"),
];

export const COLOR_BY_ID: Record<string, ColorMeta> = Object.fromEntries(COLORS.map((c) => [c.id, c]));

// ---------------------------------------------------------------- Other attributes

export const PATTERNS = [
  { id: "solid", label: "Solid", weight: 0 },
  { id: "textured", label: "Textured solid", weight: 0.25 },
  { id: "micro", label: "Micro pattern (birdseye, pin-dot)", weight: 0.5 },
  { id: "stripe", label: "Stripe", weight: 1 },
  { id: "check", label: "Check / plaid", weight: 1 },
  { id: "print", label: "Print", weight: 1 },
  { id: "graphic", label: "Graphic / logo", weight: 1 },
  { id: "small-logo", label: "Small logo", weight: 0.25 },
  { id: "colorblock", label: "Color block", weight: 0.75 },
] as const;
export const PATTERN_WEIGHT: Record<string, number> = Object.fromEntries(PATTERNS.map((p) => [p.id, p.weight]));

/** weight: 1 light/summer, 2 mid, 3 heavy/winter. sheen: technical/shiny surfaces */
export const MATERIALS = [
  { id: "cotton", label: "Cotton", weight: 1, texture: "smooth" },
  { id: "cotton-pique", label: "Cotton piqué", weight: 1, texture: "pique" },
  { id: "jersey", label: "Jersey knit", weight: 1, texture: "smooth" },
  { id: "poplin", label: "Poplin / broadcloth", weight: 1, texture: "crisp" },
  { id: "oxford", label: "Oxford cloth", weight: 1, texture: "crisp" },
  { id: "linen", label: "Linen / linen blend", weight: 1, texture: "slub" },
  { id: "textured-knit", label: "Textured knit", weight: 2, texture: "knit" },
  { id: "waffle", label: "Waffle knit", weight: 2, texture: "knit" },
  { id: "merino", label: "Merino wool", weight: 2, texture: "knit" },
  { id: "cashmere", label: "Cashmere", weight: 3, texture: "knit" },
  { id: "wool", label: "Wool (woven)", weight: 3, texture: "woven" },
  { id: "flannel", label: "Flannel", weight: 3, texture: "brushed" },
  { id: "fleece", label: "Fleece / French terry", weight: 3, texture: "brushed" },
  { id: "denim", label: "Denim", weight: 2, texture: "twill" },
  { id: "twill", label: "Cotton twill", weight: 2, texture: "twill" },
  { id: "corduroy", label: "Corduroy", weight: 3, texture: "brushed" },
  { id: "canvas", label: "Canvas", weight: 2, texture: "twill" },
  { id: "leather", label: "Leather", weight: 3, texture: "leather" },
  { id: "suede", label: "Suede", weight: 3, texture: "leather" },
  { id: "technical", label: "Technical / synthetic", weight: 1, texture: "technical" },
  { id: "nylon", label: "Nylon (puffer, shell)", weight: 3, texture: "technical" },
  { id: "rubber", label: "Rubber / mesh", weight: 1, texture: "technical" },
  { id: "metal", label: "Metal", weight: 0, texture: "hard" },
  { id: "other", label: "Other", weight: 2, texture: "other" },
] as const;
export const MATERIAL_BY_ID: Record<string, (typeof MATERIALS)[number]> = Object.fromEntries(
  MATERIALS.map((m) => [m.id, m]),
);

export const FITS = ["slim", "regular", "relaxed", "oversized"] as const;
export type Fit = (typeof FITS)[number];

export const SEASONS = ["spring", "summer", "autumn", "winter"] as const;
export type Season = (typeof SEASONS)[number];
export const SEASON_LABELS: Record<Season, string> = { spring: "Spring", summer: "Summer", autumn: "Autumn", winter: "Winter" };

export const OCCASIONS = [
  { id: "business-professional", label: "Business professional", formality: 4.5 },
  { id: "business-casual", label: "Business casual", formality: 3.5 },
  { id: "smart-casual", label: "Smart casual", formality: 3 },
  { id: "everyday-casual", label: "Everyday casual", formality: 2 },
  { id: "streetwear", label: "Streetwear", formality: 1.75 },
  { id: "date-night", label: "Date night", formality: 3 },
  { id: "formal-event", label: "Formal event", formality: 5 },
  { id: "lounge", label: "Lounge / errands", formality: 1.25 },
] as const;
export type OccasionId = (typeof OCCASIONS)[number]["id"];
export const OCCASION_BY_ID: Record<string, (typeof OCCASIONS)[number]> = Object.fromEntries(
  OCCASIONS.map((o) => [o.id, o]),
);

export const FORMALITY_LABELS: Record<number, string> = {
  1: "Lounge",
  2: "Casual",
  3: "Smart casual",
  4: "Business",
  5: "Formal",
};

export const STYLES = [
  { id: "classic", label: "Classic" },
  { id: "minimal", label: "Minimal" },
  { id: "smart", label: "Sharp / smart" },
  { id: "streetwear", label: "Streetwear" },
  { id: "relaxed", label: "Relaxed" },
] as const;
export type StyleId = (typeof STYLES)[number]["id"];

/** Slots an item can occupy in an outfit. */
export const SLOTS = ["outerwear", "layer", "base", "bottom", "shoes", "accessory"] as const;
export type Slot = (typeof SLOTS)[number];
export const SLOT_LABELS: Record<Slot, string> = {
  outerwear: "Outerwear",
  layer: "Layer",
  base: "Top",
  bottom: "Bottoms",
  shoes: "Shoes",
  accessory: "Accessory",
};

/** Which slots an item can legally fill. */
export function slotsForItem(category: Category, subcategory: string): Slot[] {
  const meta = SUBCATEGORY_BY_ID[subcategory];
  switch (category) {
    case "tops":
      if (meta?.layer === "mid") return meta.standalone ? ["base", "layer"] : ["layer", "base"];
      return ["base"];
    case "bottoms":
      return ["bottom"];
    case "shoes":
      return ["shoes"];
    case "outerwear":
      return ["outerwear"];
    default:
      return ["accessory"];
  }
}

export function defaultSlot(category: Category, subcategory: string): Slot {
  return slotsForItem(category, subcategory)[0];
}
