import { analyzeGaps } from "@/lib/engine/gaps";
import { ctx, recommendable } from "@/server/context";
import { handle, json } from "@/server/http";

export const GET = handle(async () => {
  const { userId, repo } = await ctx();
  const [items, prefs] = await Promise.all([repo.listItems(userId), repo.getPreferences(userId)]);
  return json(analyzeGaps(recommendable(items, prefs), prefs.weights, prefs));
});
