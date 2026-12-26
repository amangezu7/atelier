import clsx from "clsx";
import { COLOR_BY_ID, SUBCATEGORY_BY_ID } from "@/lib/domain/taxonomy";

type Img = { name: string; imageUrl?: string | null; primaryColor: string; secondaryColor?: string | null; subcategory: string };

/** Garment photo, or a color-swatch tile when there's no photo yet. */
export function ItemImage({ item, className, virtual, fit = "cover", sizes }: { item: Img; className?: string; virtual?: boolean; fit?: "cover" | "contain"; sizes?: string }) {
  if (item.imageUrl && !virtual) {
    return (
      <div className={clsx("relative overflow-hidden bg-tile", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element -- user uploads are already resized server-side */}
        <img src={item.imageUrl} alt={item.name} loading="lazy" decoding="async" sizes={sizes} className={clsx("absolute inset-0 size-full", fit === "cover" ? "object-cover" : "object-contain")} draggable={false} />
      </div>
    );
  }
  const c = COLOR_BY_ID[item.primaryColor];
  const c2 = item.secondaryColor ? COLOR_BY_ID[item.secondaryColor] : null;
  return (
    <div className={clsx("@container relative flex flex-col items-center justify-center gap-2 overflow-hidden bg-tile p-1 text-center", virtual && "outline-2 -outline-offset-8 outline-dashed outline-line", className)}>
      <div className="relative">
        <div className="size-14 rounded-full shadow-inner @max-[120px]:size-8 ring-1 ring-black/10 dark:ring-white/25" style={{ background: c?.hex ?? "#999" }} />
        {c2 && <div className="absolute -right-1 -bottom-1 size-6 rounded-full ring-2 ring-tile" style={{ background: c2.hex }} />}
      </div>
      <span className="line-clamp-2 px-2 text-[11px] leading-tight text-muted @max-[120px]:hidden">{virtual ? item.name : SUBCATEGORY_BY_ID[item.subcategory]?.label}</span>
      {virtual && <span className="text-[10px] font-semibold tracking-wider text-earth uppercase @max-[120px]:text-[8px]"><span className="@max-[120px]:hidden">Not owned</span><span className="hidden @max-[120px]:inline">New</span></span>}
    </div>
  );
}
