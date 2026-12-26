import { itemInputSchema, itemPatchSchema } from "@/lib/domain/validation";
import { ctx } from "@/server/context";
import { handle, json, notFound, readJson } from "@/server/http";
import { deleteImage } from "@/server/images";

type P = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, { params }: P) => {
  const { userId, repo } = await ctx();
  const item = await repo.getItem(userId, (await params).id);
  if (!item) throw notFound("Item not found");
  return json(item);
});

export const PATCH = handle(async (req: Request, { params }: P) => {
  const { userId, repo } = await ctx();
  const { id } = await params;
  const existing = await repo.getItem(userId, id);
  if (!existing) throw notFound("Item not found");
  const patch = itemPatchSchema.parse(await readJson(req));
  // Merge then validate the complete item so partial updates can't break invariants.
  const merged = itemInputSchema.parse({ ...existing, ...patch });
  const updated = await repo.updateItem(userId, id, merged);
  if (existing.imageUrl && existing.imageUrl !== merged.imageUrl) await deleteImage(userId, existing.imageUrl);
  return json(updated);
});

export const DELETE = handle(async (_req: Request, { params }: P) => {
  const { userId, repo } = await ctx();
  const res = await repo.deleteItem(userId, (await params).id);
  if (!res.deleted) throw notFound("Item not found");
  await deleteImage(userId, res.imageUrl);
  return json({ ok: true });
});
