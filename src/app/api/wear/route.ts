import { z } from "zod";
import { componentSchema } from "@/lib/domain/validation";
import { ctx, todayLocal } from "@/server/context";
import { handle, json, readJson } from "@/server/http";

export const GET = handle(async () => {
  const { userId, repo } = await ctx();
  return json((await repo.listWear(userId)).sort((a, b) => b.wornOn.localeCompare(a.wornOn)));
});

/** Log an unsaved combination (e.g. from Dress Me) as worn. */
const schema = z.object({ wornOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), components: z.array(componentSchema).min(1).max(12) });
export const POST = handle(async (req: Request) => {
  const { userId, repo } = await ctx();
  const { wornOn, components } = schema.parse(await readJson(req));
  return json(await repo.recordWear(userId, { wornOn: wornOn ?? todayLocal(), outfitId: null, itemIds: components.map((c) => c.itemId) }), 201);
});
