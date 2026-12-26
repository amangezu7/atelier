import { computeAnalytics } from "@/lib/engine/analytics";
import { ctx } from "@/server/context";
import { handle, json } from "@/server/http";

export const GET = handle(async () => {
  const { userId, repo } = await ctx();
  const [items, outfits, wear, prefs] = await Promise.all([repo.listItems(userId), repo.listOutfits(userId), repo.listWear(userId), repo.getPreferences(userId)]);
  return json(computeAnalytics(items, outfits, wear, prefs.weights));
});
