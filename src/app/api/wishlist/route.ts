import { wishlistInputSchema } from "@/lib/domain/validation";
import { SUBCATEGORY_BY_ID } from "@/lib/domain/taxonomy";
import { ctx } from "@/server/context";
import { handle, HttpError, json, readJson } from "@/server/http";

export const GET = handle(async () => {
  const { userId, repo } = await ctx();
  return json((await repo.listWishlist(userId)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
});

export const POST = handle(async (req: Request) => {
  const { userId, repo } = await ctx();
  const input = wishlistInputSchema.parse(await readJson(req));
  if (SUBCATEGORY_BY_ID[input.subcategory]?.category !== input.category) throw new HttpError(400, "Subcategory does not match category");
  if (input.recommendationKey && (await repo.listWishlist(userId)).some((w) => w.recommendationKey === input.recommendationKey && w.status === "wanted"))
    throw new HttpError(409, "Already on your wishlist");
  return json(await repo.createWishlist(userId, input), 201);
});
