import { generateSchema } from "@/lib/domain/validation";
import { generateOutfits } from "@/lib/engine/generate";
import { ctx, recommendable } from "@/server/context";
import { handle, json, readJson } from "@/server/http";

export const POST = handle(async (req: Request) => {
  const { userId, repo } = await ctx();
  const input = generateSchema.parse(await readJson(req));
  const [items, prefs] = await Promise.all([repo.listItems(userId), repo.getPreferences(userId)]);
  const pool = recommendable(items, prefs);
  // Locked items are always usable, even placeholders/unavailable ones the user chose explicitly.
  const lockedIds = new Set(input.locked.map((l) => l.itemId));
  for (const i of items) if (lockedIds.has(i.id) && !pool.includes(i)) pool.push(i);
  const results = generateOutfits(pool, input, {
    weights: prefs.weights,
    locked: input.locked,
    excludeItemIds: input.excludeItemIds,
    count: input.count,
    favoriteColors: prefs.favoriteColors,
    avoidColors: prefs.avoidColors,
  });
  return json({ method: "rule-based", results });
});
