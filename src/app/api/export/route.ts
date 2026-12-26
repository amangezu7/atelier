import { ctx } from "@/server/context";
import { handle } from "@/server/http";

export const GET = handle(async () => {
  const { userId, repo } = await ctx();
  const data = await repo.exportAll(userId);
  return new Response(JSON.stringify(data, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="wardrobe-export-${new Date().toISOString().slice(0, 10)}.json"` },
  });
});
