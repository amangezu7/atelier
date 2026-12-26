import { requireUserId } from "@/server/session";
import { handle, HttpError } from "@/server/http";
import { readImage } from "@/server/images";

export const GET = handle(async (_req: Request, { params }: { params: Promise<{ user: string; file: string }> }) => {
  const userId = await requireUserId();
  const { user, file } = await params;
  if (decodeURIComponent(user) !== userId) throw new HttpError(404, "Not found");
  const data = await readImage(userId, file);
  if (!data) throw new HttpError(404, "Not found");
  return new Response(new Uint8Array(data), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable" },
  });
});
