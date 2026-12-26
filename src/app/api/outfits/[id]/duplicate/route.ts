import { ctx } from "@/server/context";
import { handle, json, notFound } from "@/server/http";

export const POST = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { userId, repo } = await ctx();
  const o = await repo.getOutfit(userId, (await params).id);
  if (!o) throw notFound("Outfit not found");
  const copy = await repo.createOutfit(userId, {
    name: `${o.name} (copy)`.slice(0, 120),
    occasion: o.occasion,
    seasons: o.seasons,
    rating: o.rating,
    favorite: false,
    notes: o.notes,
    source: "manual",
    components: o.components.map((c) => ({ itemId: c.itemId, slot: c.slot })),
    compatibilityScore: o.compatibilityScore,
    scoreBreakdown: o.scoreBreakdown,
  });
  return json(copy, 201);
});
