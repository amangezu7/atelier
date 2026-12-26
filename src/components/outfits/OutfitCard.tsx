"use client";
import Link from "next/link";
import { Check, Copy, Heart, Pencil, Trash2 } from "lucide-react";
import type { ClothingItem, OutfitWithItems } from "@/lib/domain/models";
import { OCCASION_BY_ID, SEASON_LABELS } from "@/lib/domain/taxonomy";
import { api, prettyDate, refreshAll, todayLocal } from "@/lib/client/api";
import { OutfitBoard, resolveComponents } from "./OutfitBoard";
import { ScoreRing } from "./Score";
import { IconButton } from "../ui/Button";
import { Badge, Stars } from "../ui/misc";
import { useAction } from "../ui/Toast";
import { useConfirm } from "../ui/Confirm";

export function OutfitCard({ outfit, byId, lastWorn }: { outfit: OutfitWithItems; byId: Map<string, ClothingItem>; lastWorn?: string }) {
  const run = useAction();
  const confirm = useConfirm();
  const comps = resolveComponents(outfit.components, byId);
  const unavailable = outfit.components.some((c) => byId.get(c.itemId)?.unavailable);
  const patch = (body: object, msg?: string) => run(async () => { await api.patch(`/api/outfits/${outfit.id}`, body); await refreshAll(); }, msg);

  return (
    <article className="animate-fade-up flex flex-col rounded-3xl bg-surface p-3">
      <Link href={`/builder?outfit=${outfit.id}`} className="block" aria-label={`Edit ${outfit.name}`}>
        <OutfitBoard components={comps} compact />
      </Link>
      <div className="mt-3 flex items-start gap-3 px-1">
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-medium">{outfit.name}</h3>
          <div className="mt-1 flex flex-wrap gap-1">
            {outfit.occasion && <Badge>{OCCASION_BY_ID[outfit.occasion]?.label}</Badge>}
            {outfit.seasons.map((s) => <Badge key={s}>{SEASON_LABELS[s]}</Badge>)}
            {outfit.source === "sample" && <Badge tone="warn">Sample</Badge>}
            {unavailable && <Badge tone="danger">Item unavailable</Badge>}
          </div>
        </div>
        <ScoreRing score={outfit.compatibilityScore} size={42} />
      </div>
      <div className="mt-2 flex items-center justify-between px-1">
        <Stars value={outfit.rating} onChange={(r) => patch({ rating: r })} size="sm" />
        <span className="text-[11px] text-muted">{lastWorn ? `Worn ${prettyDate(lastWorn)}` : "Not worn yet"}</span>
      </div>
      <div className="mt-2 flex items-center border-t border-line pt-2">
        <IconButton label={outfit.favorite ? "Unfavorite" : "Favorite"} active={outfit.favorite} onClick={() => patch({ favorite: !outfit.favorite })}>
          <Heart className={outfit.favorite ? "size-4 fill-ink" : "size-4"} />
        </IconButton>
        <IconButton label="Wear today" onClick={() => run(async () => { await api.post(`/api/outfits/${outfit.id}/wear`, { wornOn: todayLocal() }); await refreshAll(); }, "Logged as worn today")}>
          <Check className="size-4" />
        </IconButton>
        <Link href={`/builder?outfit=${outfit.id}`} className="grid size-9 place-items-center rounded-full text-muted hover:bg-surface-2" aria-label="Edit" title="Edit">
          <Pencil className="size-4" />
        </Link>
        <IconButton label="Duplicate" onClick={() => run(async () => { await api.post(`/api/outfits/${outfit.id}/duplicate`); await refreshAll(); }, "Duplicated")}>
          <Copy className="size-4" />
        </IconButton>
        <IconButton
          label="Delete"
          className="ml-auto"
          onClick={async () => {
            if (await confirm({ title: "Delete outfit?", body: `“${outfit.name}” will be removed. Your clothing items stay in your wardrobe.`, confirm: "Delete", danger: true }))
              run(async () => { await api.del(`/api/outfits/${outfit.id}`); await refreshAll(); }, "Outfit deleted");
          }}
        >
          <Trash2 className="size-4" />
        </IconButton>
      </div>
    </article>
  );
}
