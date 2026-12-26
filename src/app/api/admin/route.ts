import { adminSchema } from "@/lib/domain/validation";
import { ctx } from "@/server/context";
import { handle, json, readJson } from "@/server/http";
import { deleteImage } from "@/server/images";

export const POST = handle(async (req: Request) => {
  const { userId, repo } = await ctx();
  const { action } = adminSchema.parse(await readJson(req));
  switch (action) {
    case "restore-samples":
      await repo.restoreSamples(userId);
      return json({ ok: true, message: "Sample items and outfits restored." });
    case "remove-placeholders":
      return json({ ok: true, message: `Removed ${await repo.removePlaceholders(userId)} placeholder items.` });
    case "remove-sample-outfits":
      return json({ ok: true, message: `Removed ${await repo.removeSampleOutfits(userId)} sample outfits.` });
    case "clear-all": {
      const { imageUrls } = await repo.clearAll(userId);
      await Promise.all(imageUrls.map((u) => deleteImage(userId, u)));
      return json({ ok: true, message: "Wardrobe cleared." });
    }
  }
});
