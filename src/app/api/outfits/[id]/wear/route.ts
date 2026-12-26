import { wearSchema } from "@/lib/domain/validation";
import { ctx, todayLocal } from "@/server/context";
import { handle, json, notFound, readJson } from "@/server/http";

export const POST = handle(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { userId, repo } = await ctx();
  const o = await repo.getOutfit(userId, (await params).id);
  if (!o) throw notFound("Outfit not found");
  const { wornOn } = wearSchema.parse(await readJson(req).catch(() => ({})));
  return json(await repo.recordWear(userId, { wornOn: wornOn ?? todayLocal(), outfitId: o.id, itemIds: o.components.map((c) => c.itemId) }), 201);
});
