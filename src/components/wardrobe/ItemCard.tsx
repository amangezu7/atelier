"use client";
import Link from "next/link";
import { Heart, EyeOff } from "lucide-react";
import type { ClothingItem } from "@/lib/domain/models";
import { SUBCATEGORY_BY_ID } from "@/lib/domain/taxonomy";
import { ItemImage } from "./ItemImage";
import clsx from "clsx";

export function ItemCard({ item, href, onClick, selected }: { item: ClothingItem; href?: string; onClick?: () => void; selected?: boolean }) {
  const body = (
    <>
      <div className="relative">
        <ItemImage item={item} className={clsx("aspect-[3/4] rounded-2xl transition duration-300 group-hover:scale-[1.015]", item.unavailable && "opacity-45 grayscale")} />
        <div className="absolute top-2 left-2 flex gap-1">
          {item.source === "placeholder" && <span className="rounded-full bg-surface/90 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-earth uppercase backdrop-blur">Placeholder</span>}
          {item.unavailable && (
            <span className="flex items-center gap-1 rounded-full bg-surface/90 px-2 py-0.5 text-[10px] font-medium backdrop-blur">
              <EyeOff className="size-3" /> Unavailable
            </span>
          )}
        </div>
        {item.favorite && <Heart className="absolute top-2.5 right-2.5 size-4 fill-ink text-ink drop-shadow" />}
        {selected && <div className="absolute inset-0 rounded-2xl ring-2 ring-ink ring-offset-2 ring-offset-bg" />}
      </div>
      <div className="mt-2 px-0.5">
        <p className="truncate text-sm font-medium">{item.name}</p>
        <p className="truncate text-xs text-muted">
          {[item.brand, SUBCATEGORY_BY_ID[item.subcategory]?.label].filter(Boolean).join(" · ")}
        </p>
      </div>
    </>
  );
  const cls = "group block text-left animate-fade-up";
  if (href) return <Link href={href} className={cls}>{body}</Link>;
  return <button type="button" onClick={onClick} className={cls}>{body}</button>;
}
