/**
 * Photo storage.
 * - local backend: files in data/uploads/<userId>/
 * - supabase backend: private Storage bucket "wardrobe" at <userId>/<file>
 * Either way the app refers to a photo as /api/images/<userId>/<file>, served
 * by an API route that checks the requester owns it.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { nanoid } from "nanoid";
import sharp from "sharp";
import { PHOTO_BUCKET, isSupabase } from "@/lib/supabase/config";
import { DATA_DIR } from "./repo/local";
import { HttpError } from "./http";

const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "image/avif", "image/gif"]);

async function storage() {
  const { supabaseServer } = await import("./supabase/server");
  return (await supabaseServer()).storage.from(PHOTO_BUCKET);
}

export async function saveUpload(userId: string, file: File): Promise<string> {
  if (file.size > MAX_UPLOAD_BYTES) throw new HttpError(413, "Photo is larger than 15 MB");
  if (file.type && !ALLOWED.has(file.type)) throw new HttpError(415, `Unsupported image type ${file.type}`);
  const input = Buffer.from(await file.arrayBuffer());
  let output: Buffer;
  try {
    // Normalise: honour EXIF rotation, cap size, strip metadata (incl. GPS), re-encode as JPEG.
    output = await sharp(input).rotate().resize(1200, 1600, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  } catch {
    throw new HttpError(415, "That file could not be read as an image (HEIC from older iPhones may need converting to JPEG).");
  }
  const name = `${nanoid(16)}.jpg`;
  safeSegment(userId);
  if (isSupabase()) {
    const { error } = await (await storage()).upload(`${userId}/${name}`, output, { contentType: "image/jpeg", upsert: false });
    if (error) {
      console.error("[storage] upload", error);
      throw new HttpError(500, "Couldn't store the photo");
    }
  } else {
    const dir = path.join(UPLOAD_DIR, userId);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, name), output);
  }
  return `/api/images/${encodeURIComponent(userId)}/${name}`;
}

function safeSegment(s: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(s)) throw new HttpError(400, "Bad path");
  return s;
}
function safeFile(file: string) {
  if (!/^[A-Za-z0-9_-]+\.jpg$/.test(file)) throw new HttpError(400, "Bad file name");
  return file;
}

/** Bytes of a photo owned by userId, or null if missing. */
export async function readImage(userId: string, file: string): Promise<Buffer | null> {
  safeSegment(userId);
  safeFile(file);
  if (isSupabase()) {
    const { data, error } = await (await storage()).download(`${userId}/${file}`);
    if (error || !data) return null;
    return Buffer.from(await data.arrayBuffer());
  }
  try {
    return await fs.readFile(path.join(UPLOAD_DIR, userId, file));
  } catch {
    return null;
  }
}

/** Delete an uploaded image owned by userId. Seed/static images are ignored. */
export async function deleteImage(userId: string, url: string | null | undefined) {
  if (!url) return;
  const prefix = `/api/images/${encodeURIComponent(userId)}/`;
  if (!url.startsWith(prefix)) return;
  const file = url.slice(prefix.length);
  try {
    safeFile(file);
    if (isSupabase()) await (await storage()).remove([`${userId}/${file}`]);
    else await fs.unlink(path.join(UPLOAD_DIR, safeSegment(userId), file));
  } catch {
    /* already gone */
  }
}
