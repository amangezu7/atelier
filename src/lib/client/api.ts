"use client";
import useSWR, { mutate as globalMutate } from "swr";
import { isSupabase } from "@/lib/supabase/config";
import type { ClothingItem, OutfitWithItems, StylingPreferences, WearEvent, WishlistItem } from "@/lib/domain/models";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  const init: RequestInit = { method, headers: {} };
  if (body instanceof FormData) init.body = body;
  else if (body !== undefined) {
    init.body = JSON.stringify(body);
    (init.headers as Record<string, string>)["Content-Type"] = "application/json";
  }
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new ApiError(0, "Network error — is the app server running?");
  }
  if (res.status === 401 && isSupabase() && typeof window !== "undefined") {
    window.location.assign(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? `Request failed (${res.status})`);
  return data as T;
}

export const api = {
  get: <T>(url: string) => request<T>("GET", url),
  post: <T>(url: string, body?: unknown) => request<T>("POST", url, body ?? {}),
  patch: <T>(url: string, body: unknown) => request<T>("PATCH", url, body),
  put: <T>(url: string, body: unknown) => request<T>("PUT", url, body),
  del: <T>(url: string) => request<T>("DELETE", url),
};

export function useApi<T>(key: string | null) {
  return useSWR<T>(key, (u: string) => api.get<T>(u));
}

export const useItems = () => useApi<ClothingItem[]>("/api/items");
export const useOutfits = () => useApi<OutfitWithItems[]>("/api/outfits");
export const usePrefs = () => useApi<StylingPreferences>("/api/preferences");
export const useWishlist = () => useApi<WishlistItem[]>("/api/wishlist");
export const useWear = () => useApi<WearEvent[]>("/api/wear");

/** Refresh everything derived from wardrobe data after a write. */
export function refreshAll() {
  return globalMutate((key) => typeof key === "string" && key.startsWith("/api/"), undefined, { revalidate: true });
}

/** Longest side sent to the server; it stores at most 1200×1600, so this keeps detail for the crop step. */
const UPLOAD_MAX_SIDE = 2000;
const SMALL_ENOUGH = 1.5 * 1024 * 1024;

/**
 * Downscale large photos in the browser before upload. Hosts such as Vercel reject request
 * bodies over ~4.5 MB, and phone photos are often 3–8 MB. If the browser can't decode the
 * file (e.g. HEIC outside Safari), the original is sent and the server handles it.
 */
async function shrinkForUpload(file: Blob): Promise<Blob> {
  if (file.size <= SMALL_ENOUGH || typeof createImageBitmap !== "function") return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, UPLOAD_MAX_SIDE / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.88));
    return out && out.size < file.size ? out : file;
  } catch {
    return file;
  }
}

export async function uploadPhoto(file: Blob, name = "photo.jpg"): Promise<string> {
  const small = await shrinkForUpload(file);
  const fd = new FormData();
  if (small !== file) fd.append("file", new File([small], name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }));
  else fd.append("file", file instanceof File ? file : new File([file], name, { type: file.type || "image/jpeg" }));
  const { url } = await api.post<{ url: string }>("/api/uploads", fd);
  return url;
}

export function todayLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const money = (n: number | null | undefined) =>
  n == null ? "—" : n.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: n % 1 ? 2 : 0 });

export const prettyDate = (s: string) =>
  new Date(s.length === 10 ? s + "T12:00:00" : s).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
