"use client";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { ClothingItem } from "@/lib/domain/models";
import { SLOT_LABELS, slotsForItem, type Slot } from "@/lib/domain/taxonomy";
import { Sheet } from "../ui/Sheet";
import { inputCls } from "../ui/Field";
import { ItemCard } from "./ItemCard";
import { Empty } from "../ui/misc";

/** Choose a wardrobe item that can fill the given slot. */
export function ItemPicker({ open, slot, items, onClose, onPick, selectedId }: { open: boolean; slot: Slot | null; items: ClothingItem[]; onClose: () => void; onPick: (i: ClothingItem) => void; selectedId?: string }) {
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    if (!slot) return [];
    const n = q.trim().toLowerCase();
    return items
      .filter((i) => slotsForItem(i.category, i.subcategory).includes(slot))
      .filter((i) => !n || `${i.name} ${i.brand ?? ""} ${i.primaryColor}`.toLowerCase().includes(n))
      .sort((a, b) => Number(a.unavailable) - Number(b.unavailable) || Number(b.favorite) - Number(a.favorite) || a.name.localeCompare(b.name));
  }, [items, slot, q]);
  return (
    <Sheet open={open} onClose={onClose} title={slot ? `Choose ${SLOT_LABELS[slot].toLowerCase()}` : ""} size="lg">
      <div className="relative mb-4">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
        <input className={`${inputCls} pl-9`} placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search items" />
      </div>
      {list.length === 0 ? (
        <Empty title="Nothing fits this slot" body="Add items in this category to your wardrobe first." />
      ) : (
        <div className="grid grid-cols-3 gap-x-2.5 gap-y-4 sm:grid-cols-4">
          {list.map((i) => (
            <ItemCard key={i.id} item={i} selected={i.id === selectedId} onClick={() => { onPick(i); setQ(""); }} />
          ))}
        </div>
      )}
    </Sheet>
  );
}
