import { wishlistPatchSchema } from "@/lib/domain/validation";
import { ctx } from "@/server/context";
import { handle, json, notFound, readJson } from "@/server/http";

type P = { params: Promise<{ id: string }> };

export const PATCH = handle(async (req: Request, { params }: P) => {
  const { userId, repo } = await ctx();
  const w = await repo.updateWishlist(userId, (await params).id, wishlistPatchSchema.parse(await readJson(req)));
  if (!w) throw notFound("Wishlist item not found");
  return json(w);
});

export const DELETE = handle(async (_req: Request, { params }: P) => {
  const { userId, repo } = await ctx();
  if (!(await repo.deleteWishlist(userId, (await params).id))) throw notFound("Wishlist item not found");
  return json({ ok: true });
});
