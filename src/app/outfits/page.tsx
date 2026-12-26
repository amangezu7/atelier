"use client";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { BookMarked, Plus, X } from "lucide-react";
import { COLORS, COLOR_BY_ID, OCCASIONS, SEASONS, SEASON_LABELS } from "@/lib/domain/taxonomy";
import { useItems, useOutfits, useWear } from "@/lib/client/api";
import { OutfitCard } from "@/components/outfits/OutfitCard";
import { LinkButton } from "@/components/ui/Button";
import { Chip, Select } from "@/components/ui/Field";
import { Empty, PageHeader, Skeleton } from "@/components/ui/misc";

const TABS = [
  { id: "all", label: "All" },
  { id: "favorites", label: "Favorites" },
  ...OCCASIONS.filter((o) => o.id !== "lounge").map((o) => ({ id: o.id as string, label: o.label as string })),
  { id: "season:summer", label: "Summer" },
  { id: "season:winter", label: "Winter" },
];

export default function OutfitsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <Library />
    </Suspense>
  );
}

function Library() {
  const params = useSearchParams();
  const { data: outfits, isLoading, error } = useOutfits();
  const { data: items } = useItems();
  const { data: wear } = useWear();
  const [tab, setTab] = useState("all");
  const [season, setSeason] = useState("");
  const [minRating, setMinRating] = useState("");
  const [color, setColor] = useState("");
  const [itemId, setItemId] = useState(params.get("item") ?? "");
  const [sort, setSort] = useState("recent");

  const byId = useMemo(() => new Map((items ?? []).map((i) => [i.id, i])), [items]);
  const lastWorn = useMemo(() => {
    const m = new Map<string, string>();
    for (const w of wear ?? []) if (w.outfitId && (m.get(w.outfitId) ?? "") < w.wornOn) m.set(w.outfitId, w.wornOn);
    return m;
  }, [wear]);

  const list = useMemo(() => {
    let l = outfits ?? [];
    if (tab === "favorites") l = l.filter((o) => o.favorite);
    else if (tab.startsWith("season:")) l = l.filter((o) => o.seasons.includes(tab.slice(7) as never));
    else if (tab !== "all") l = l.filter((o) => o.occasion === tab);
    if (season) l = l.filter((o) => o.seasons.includes(season as never));
    if (minRating) l = l.filter((o) => o.rating >= Number(minRating));
    if (color) l = l.filter((o) => o.components.some((c) => byId.get(c.itemId)?.primaryColor === color));
    if (itemId) l = l.filter((o) => o.components.some((c) => c.itemId === itemId));
    const s = [...l];
    if (sort === "rating") s.sort((a, b) => b.rating - a.rating);
    if (sort === "score") s.sort((a, b) => (b.compatibilityScore ?? 0) - (a.compatibilityScore ?? 0));
    if (sort === "worn") s.sort((a, b) => (lastWorn.get(b.id) ?? "").localeCompare(lastWorn.get(a.id) ?? ""));
    return s;
  }, [outfits, tab, season, minRating, color, itemId, sort, byId, lastWorn]);

  const filterItem = itemId ? byId.get(itemId) : undefined;
  const tops = (items ?? []).filter((i) => i.category !== "accessories").sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div>
      <PageHeader title="My Outfits" subtitle={outfits ? `${outfits.length} saved` : undefined} actions={<LinkButton href="/builder" variant="primary"><Plus className="size-4" /> New outfit</LinkButton>} />

      <div className="scrollbar-none -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
        {TABS.map((t) => (
          <Chip key={t.id} active={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</Chip>
        ))}
      </div>
      <div className="mb-6 grid grid-cols-2 gap-2 md:grid-cols-5">
        <Select value={season} onChange={setSeason} placeholder="Any season" options={SEASONS.map((s) => ({ value: s, label: SEASON_LABELS[s] }))} aria-label="Season" />
        <Select value={minRating} onChange={setMinRating} placeholder="Any rating" options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n}★ & up` }))} aria-label="Minimum rating" />
        <Select value={color} onChange={setColor} placeholder="Any color" options={COLORS.map((c) => ({ value: c.id, label: c.label }))} aria-label="Color" />
        <Select value={itemId} onChange={setItemId} placeholder="Any item" options={tops.map((i) => ({ value: i.id, label: i.name }))} aria-label="Contains item" />
        <Select value={sort} onChange={setSort} options={[{ value: "recent", label: "Recently edited" }, { value: "rating", label: "Top rated" }, { value: "score", label: "Highest score" }, { value: "worn", label: "Recently worn" }]} aria-label="Sort" className="col-span-2 md:col-span-1" />
      </div>
      {filterItem && (
        <div className="mb-5 flex items-center gap-2 text-sm">
          Outfits with <strong className="font-medium">{filterItem.name}</strong>
          <button onClick={() => setItemId("")} className="grid size-6 place-items-center rounded-full bg-surface-2" aria-label="Clear item filter"><X className="size-3" /></button>
        </div>
      )}
      {color && <p className="-mt-3 mb-5 text-xs text-muted">Showing outfits containing {COLOR_BY_ID[color]?.label.toLowerCase()}</p>}

      {error ? (
        <Empty title="Couldn't load outfits" body={error.message} />
      ) : isLoading || !items ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="aspect-[3/4]" />)}</div>
      ) : list.length === 0 ? (
        <Empty icon={<BookMarked className="size-8" />} title={outfits?.length ? "No outfits match" : "No saved outfits yet"} body={outfits?.length ? "Try another category or clear filters." : "Build one in the Outfit Builder or pick one from Dress Me."} action={<LinkButton href="/builder" variant="primary">Open builder</LinkButton>} />
      ) : (
        <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          {list.map((o) => <OutfitCard key={o.id} outfit={o} byId={byId} lastWorn={lastWorn.get(o.id)} />)}
        </div>
      )}
    </div>
  );
}
