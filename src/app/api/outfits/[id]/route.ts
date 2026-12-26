import { outfitPatchSchema } from "@/lib/domain/validation";
import { ctx, rescore } from "@/server/context";
import { handle, json, notFound, readJson } from "@/server/http";
import { scoreForSave } from "@/server/outfits";

type P = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, { params }: P) => {
  const { userId, repo } = await ctx();
  const o = await repo.getOutfit(userId, (await params).id);
  if (!o) throw notFound("Outfit not found");
  const [items, prefs] = await Promise.all([repo.listItems(userId), repo.getPreferences(userId)]);
  return json(rescore(o, new Map(items.map((i) => [i.id, i])), prefs));
});

export const PATCH = handle(async (req: Request, { params }: P) => {
  const { userId, repo } = await ctx();
  const { id } = await params;
  const existing = await repo.getOutfit(userId, id);
  if (!existing) throw notFound("Outfit not found");
  const patch = outfitPatchSchema.parse(await readJson(req));
  const components = patch.components ?? existing.components.map((c) => ({ itemId: c.itemId, slot: c.slot }));
  const score = await scoreForSave(repo, userId, { components, occasion: patch.occasion ?? existing.occasion, seasons: patch.seasons ?? existing.seasons });
  return json(await repo.updateOutfit(userId, id, { ...patch, ...score }));
});

export const DELETE = handle(async (_req: Request, { params }: P) => {
  const { userId, repo } = await ctx();
  if (!(await repo.deleteOutfit(userId, (await params).id))) throw notFound("Outfit not found");
  return json({ ok: true });
});
