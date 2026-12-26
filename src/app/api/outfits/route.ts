import { outfitInputSchema } from "@/lib/domain/validation";
import { ctx, rescore } from "@/server/context";
import { handle, json, readJson } from "@/server/http";
import { scoreForSave } from "@/server/outfits";

export const GET = handle(async () => {
  const { userId, repo } = await ctx();
  const [outfits, items, prefs] = await Promise.all([repo.listOutfits(userId), repo.listItems(userId), repo.getPreferences(userId)]);
  const byId = new Map(items.map((i) => [i.id, i]));
  return json(outfits.map((o) => rescore(o, byId, prefs)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
});

export const POST = handle(async (req: Request) => {
  const { userId, repo } = await ctx();
  const input = outfitInputSchema.parse(await readJson(req));
  const score = await scoreForSave(repo, userId, input);
  return json(await repo.createOutfit(userId, { ...input, ...score }), 201);
});
