import { dressMeSchema } from "@/lib/domain/validation";
import { dressMe } from "@/lib/engine/dress-me";
import { ctx } from "@/server/context";
import { handle, json, readJson } from "@/server/http";

export const POST = handle(async (req: Request) => {
  const { userId, repo } = await ctx();
  const input = dressMeSchema.parse(await readJson(req));
  const [items, outfits, wear, prefs] = await Promise.all([repo.listItems(userId), repo.listOutfits(userId), repo.listWear(userId), repo.getPreferences(userId)]);
  const results = dressMe(items, outfits, wear, input, prefs);
  return json({ method: "rule-based", results });
});
