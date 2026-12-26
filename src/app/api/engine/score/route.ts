import { scoreSchema } from "@/lib/domain/validation";
import { explain, scoreOutfit } from "@/lib/engine/score";
import { toPieces } from "@/lib/engine/generate";
import { ctx } from "@/server/context";
import { handle, json, readJson } from "@/server/http";

export const POST = handle(async (req: Request) => {
  const { userId, repo } = await ctx();
  const input = scoreSchema.parse(await readJson(req));
  const [items, prefs] = await Promise.all([repo.listItems(userId), repo.getPreferences(userId)]);
  const s = scoreOutfit(toPieces(input.components, new Map(items.map((i) => [i.id, i]))), { occasion: input.occasion, season: input.season }, prefs.weights);
  return json({ ...s, explanation: explain(s), method: "rule-based" });
});
