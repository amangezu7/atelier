"use client";
import clsx from "clsx";
import { Lock, LockOpen, Plus, RefreshCw, X } from "lucide-react";
import type { ClothingItem } from "@/lib/domain/models";
import { SLOT_LABELS, type Slot } from "@/lib/domain/taxonomy";
import { CANDIDATES } from "@/lib/engine/gaps";
import { ItemImage } from "../wardrobe/ItemImage";

export type BoardItem = Pick<ClothingItem, "id" | "name" | "imageUrl" | "primaryColor" | "secondaryColor" | "subcategory"> & { virtual?: boolean };
export type BoardComponent = { slot: Slot; item: BoardItem };

/** Resolve components to displayable items; "virtual:<key>" ids are hypothetical purchases. */
export function resolveComponents(components: { itemId: string; slot: Slot }[], byId: Map<string, ClothingItem>): BoardComponent[] {
  return components.flatMap((c): BoardComponent[] => {
    if (c.itemId.startsWith("virtual:")) {
      const cand = CANDIDATES.find((x) => x.key === c.itemId.slice(8));
      return cand ? [{ slot: c.slot, item: { id: c.itemId, name: cand.title, imageUrl: null, primaryColor: cand.color, secondaryColor: null, subcategory: cand.subcategory, virtual: true } }] : [];
    }
    const item = byId.get(c.itemId);
    return item ? [{ slot: c.slot, item }] : [];
  });
}

interface Interactive {
  onPick: (slot: Slot) => void;
  onRemove: (slot: Slot, itemId: string) => void;
  onToggleLock: (slot: Slot) => void;
  locked: Set<Slot>;
  showEmpty: Slot[];
}

/** Flat-lay outfit board: upper-body layers on top, trousers and shoes below. */
export function OutfitBoard({ components, compact, interactive, className }: { components: BoardComponent[]; compact?: boolean; interactive?: Interactive; className?: string }) {
  const get = (s: Slot) => components.find((c) => c.slot === s);
  const accessories = components.filter((c) => c.slot === "accessory");
  const uppers = (["outerwear", "layer", "base"] as Slot[]).filter((s) => get(s) || interactive?.showEmpty.includes(s));
  const gap = compact ? "gap-1" : "gap-2 md:gap-3";
  const round = compact ? "rounded-lg" : "rounded-2xl";

  const tile = (slot: Slot, c: BoardComponent | undefined, aspect: string, key?: string) => {
    if (!c) {
      if (!interactive) return <div key={key ?? slot} className={clsx(aspect, round, "bg-tile/60")} />;
      return (
        <button key={key ?? slot} type="button" onClick={() => interactive.onPick(slot)} className={clsx(aspect, round, "flex flex-col items-center justify-center gap-1 border border-dashed border-line text-muted transition hover:border-ink-2 hover:text-ink")}>
          <Plus className="size-5" />
          <span className="text-xs">{SLOT_LABELS[slot]}</span>
        </button>
      );
    }
    const isLocked = interactive?.locked.has(slot);
    return (
      <div key={key ?? `${slot}-${c.item.id}`} className={clsx("group relative min-w-0 animate-fade-up", aspect)}>
        <ItemImage item={c.item} virtual={c.item.virtual} className={clsx("size-full", round, isLocked && "ring-2 ring-accent ring-offset-2 ring-offset-bg")} />
        {interactive && (
          <div className="absolute inset-x-1.5 top-1.5 flex justify-between">
            {slot !== "accessory" ? (
              <button type="button" onClick={() => interactive.onToggleLock(slot)} className={clsx("grid size-7 place-items-center rounded-full md:size-8 shadow backdrop-blur transition", isLocked ? "bg-accent text-accent-ink" : "bg-surface/85 text-ink")} aria-label={isLocked ? `Unlock ${SLOT_LABELS[slot]}` : `Lock ${SLOT_LABELS[slot]}`} title={isLocked ? "Locked — suggestions keep this" : "Lock this piece"}>
                {isLocked ? <Lock className="size-3.5" /> : <LockOpen className="size-3.5" />}
              </button>
            ) : <span />}
            <div className="flex gap-1">
              {slot !== "accessory" && (
                <button type="button" onClick={() => interactive.onPick(slot)} className="grid size-7 place-items-center rounded-full md:size-8 bg-surface/85 text-ink shadow backdrop-blur" aria-label={`Replace ${SLOT_LABELS[slot]}`} title="Replace">
                  <RefreshCw className="size-3.5" />
                </button>
              )}
              <button type="button" onClick={() => interactive.onRemove(slot, c.item.id)} className="grid size-7 place-items-center rounded-full md:size-8 bg-surface/85 text-ink shadow backdrop-blur" aria-label={`Remove ${c.item.name}`} title="Remove">
                <X className="size-3.5" />
              </button>
            </div>
          </div>
        )}
        {!compact && <p className="mt-1.5 truncate px-0.5 text-xs text-muted">{c.item.name}</p>}
      </div>
    );
  };

  const shoes = get("shoes");
  const bottom = get("bottom");
  const showShoes = shoes || interactive?.showEmpty.includes("shoes");
  const showBottom = bottom || interactive?.showEmpty.includes("bottom");

  return (
    <div className={clsx("grid", gap, className)}>
      {uppers.length > 0 && (
        <div className={clsx("grid", gap)} style={{ gridTemplateColumns: `repeat(${uppers.length}, minmax(0, 1fr))` }}>
          {uppers.map((s) => tile(s, get(s), "aspect-[3/4]"))}
        </div>
      )}
      {(showBottom || showShoes || accessories.length > 0 || interactive) && (
        <div className={clsx("grid", gap)} style={{ gridTemplateColumns: "minmax(0, 1.15fr) minmax(0, 1fr)" }}>
          {showBottom ? tile("bottom", bottom, "aspect-[3/4]") : <div />}
          <div className={clsx("grid min-w-0 content-start", gap)}>
            {showShoes && tile("shoes", shoes, compact ? "aspect-[4/3]" : "aspect-square")}
            {(accessories.length > 0 || interactive) && (
              <div className={clsx("grid grid-cols-2", gap)}>
                {accessories.map((a, i) => tile("accessory", a, "aspect-square", `acc-${a.item.id}-${i}`))}
                {interactive && accessories.length < 4 && tile("accessory", undefined, "aspect-square", "acc-add")}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
