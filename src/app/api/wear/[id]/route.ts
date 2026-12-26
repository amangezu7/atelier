import { ctx } from "@/server/context";
import { handle, json, notFound } from "@/server/http";

export const DELETE = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { userId, repo } = await ctx();
  if (!(await repo.deleteWear(userId, (await params).id))) throw notFound("Wear entry not found");
  return json({ ok: true });
});
