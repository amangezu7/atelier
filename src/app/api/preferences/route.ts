import { preferencesSchema } from "@/lib/domain/validation";
import { ctx } from "@/server/context";
import { handle, HttpError, json, readJson } from "@/server/http";

export const GET = handle(async () => {
  const { userId, repo } = await ctx();
  return json(await repo.getPreferences(userId));
});

export const PUT = handle(async (req: Request) => {
  const { userId, repo } = await ctx();
  const patch = preferencesSchema.parse(await readJson(req));
  if (patch.weights && Object.values(patch.weights).reduce((a, b) => a + b, 0) === 0) throw new HttpError(400, "At least one weight must be above zero");
  return json(await repo.updatePreferences(userId, patch));
});
