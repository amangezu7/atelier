import { itemInputSchema } from "@/lib/domain/validation";
import { ctx } from "@/server/context";
import { handle, json, readJson } from "@/server/http";

export const GET = handle(async () => {
  const { userId, repo } = await ctx();
  return json(await repo.listItems(userId));
});

export const POST = handle(async (req: Request) => {
  const { userId, repo } = await ctx();
  const input = itemInputSchema.parse(await readJson(req));
  return json(await repo.createItem(userId, input), 201);
});
