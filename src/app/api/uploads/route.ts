import { ctx } from "@/server/context";
import { handle, HttpError, json } from "@/server/http";
import { saveUpload } from "@/server/images";

/** multipart/form-data with one "file" field → { url } */
export const POST = handle(async (req: Request) => {
  const { userId } = await ctx();
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Send a photo in the 'file' field");
  return json({ url: await saveUpload(userId, file) }, 201);
});
