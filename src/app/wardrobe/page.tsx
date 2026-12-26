"use client";
import { useMemo, useRef, useState } from "react";
import { Camera, Heart, ImagePlus, Plus, Search, SlidersHorizontal, Shirt } from "lucide-react";
import type { ClothingItem } from "@/lib/domain/models";
import type { ItemInput } from "@/lib/domain/validation";
import { CATEGORIES, CATEGORY_LABELS, COLORS, COLOR_BY_ID, OCCASIONS, SEASONS, SEASON_LABELS, type Category } from "@/lib/domain/taxonomy";
import { api, refreshAll, uploadPhoto, useItems } from "@/lib/client/api";
import { ItemCard } from "@/components/wardrobe/ItemCard";
import { EMPTY_ITEM, ItemForm, toInput } from "@/components/wardrobe/ItemForm";
import { Button } from "@/components/ui/Button";
import { Chip, Select, inputCls } from "@/components/ui/Field";
import { Empty, PageHeader, Skeleton } from "@/components/ui/misc";
import { Sheet } from "@/components/ui/Sheet";
import { useAction, useToast } from "@/components/ui/Toast";

type Sort = "newest" | "name" | "most-worn" | "least-worn" | "price";

export default function WardrobePage() {
  const { data: items, isLoading, error } = useItems();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<Category | "all">("all");
  const [color, setColor] = useState("");
  const [season, setSeason] = useState("");
  const [occasion, setOccasion] = useState("");
  const [favOnly, setFavOnly] = useState(false);
  const [availOnly, setAvailOnly] = useState(false);
  const [hidePlaceholders, setHidePlaceholders] = useState(false);
  const [sort, setSort] = useState<Sort>("newest");
  const [showFilters, setShowFilters] = useState(false);
  const [adding, setAdding] = useState(false);
  const [queue, setQueue] = useState<ClothingItem[]>([]);
  const [uploading, setUploading] = useState<{ done: number; total: number } | null>(null);
  const bulkRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const run = useAction();

  const filtered = useMemo(() => {
    if (!items) return [];
    const needle = q.trim().toLowerCase();
    const list = items.filter((i) => {
      if (cat !== "all" && i.category !== cat) return false;
      if (color && i.primaryColor !== color && i.secondaryColor !== color) return false;
      if (season && !i.seasons.includes(season as never)) return false;
      if (occasion && !i.occasions.includes(occasion as never)) return false;
      if (favOnly && !i.favorite) return false;
      if (availOnly && i.unavailable) return false;
      if (hidePlaceholders && i.source === "placeholder") return false;
      if (needle) {
        const hay = [i.name, i.brand, i.subcategory, i.material, COLOR_BY_ID[i.primaryColor]?.label, i.notes].join(" ").toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
    const by: Record<Sort, (a: ClothingItem, b: ClothingItem) => number> = {
      newest: (a, b) => b.createdAt.localeCompare(a.createdAt) || Number(a.source === "placeholder") - Number(b.source === "placeholder") || a.id.localeCompare(b.id),
      name: (a, b) => a.name.localeCompare(b.name),
      "most-worn": (a, b) => b.wearCount - a.wearCount,
      "least-worn": (a, b) => a.wearCount - b.wearCount,
      price: (a, b) => (b.purchasePrice ?? -1) - (a.purchasePrice ?? -1),
    };
    return list.sort(by[sort]);
  }, [items, q, cat, color, season, occasion, favOnly, availOnly, hidePlaceholders, sort]);

  const counts = useMemo(() => Object.fromEntries(CATEGORIES.map((c) => [c, items?.filter((i) => i.category === c).length ?? 0])), [items]);
  const activeFilters = [color, season, occasion].filter(Boolean).length + (favOnly ? 1 : 0) + (availOnly ? 1 : 0) + (hidePlaceholders ? 1 : 0);

  // Bulk upload: each photo becomes an item with default attributes, then a quick review queue opens.
  const bulkUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = Array.from(files);
    const created: ClothingItem[] = [];
    setUploading({ done: 0, total: list.length });
    for (const [n, f] of list.entries()) {
      try {
        const url = await uploadPhoto(f, f.name);
        created.push(await api.post<ClothingItem>("/api/items", { ...EMPTY_ITEM, name: `New item ${n + 1}`, imageUrl: url, seasons: [], occasions: [] }));
      } catch (e) {
        toast(`${f.name}: ${e instanceof Error ? e.message : "upload failed"}`, "error");
      }
      setUploading({ done: n + 1, total: list.length });
    }
    setUploading(null);
    await refreshAll();
    if (created.length) {
      toast(`${created.length} photo${created.length > 1 ? "s" : ""} added — add details`);
      setQueue(created);
    }
  };

  const current = queue[0];

  return (
    <div>
      <PageHeader
        title="My Wardrobe"
        subtitle={items ? `${items.length} pieces` : undefined}
        actions={
          <>
            <Button variant="outline" onClick={() => camRef.current?.click()} disabled={!!uploading} className="md:hidden">
              <Camera className="size-4" /> Camera
            </Button>
            <Button variant="outline" onClick={() => bulkRef.current?.click()} loading={!!uploading}>
              <ImagePlus className="size-4" /> {uploading ? `Uploading ${uploading.done}/${uploading.total}` : "Upload photos"}
            </Button>
            <Button variant="primary" onClick={() => setAdding(true)}>
              <Plus className="size-4" /> Add item
            </Button>
          </>
        }
      />
      <input ref={bulkRef} type="file" accept="image/*" multiple hidden onChange={(e) => { bulkUpload(e.target.files); e.target.value = ""; }} />
      <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { bulkUpload(e.target.files); e.target.value = ""; }} />

      {/* Search + filters */}
      <div className="sticky top-[57px] z-20 -mx-4 mb-5 bg-bg/90 px-4 py-2 backdrop-blur md:static md:mx-0 md:bg-transparent md:px-0 md:py-0">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <input className={`${inputCls} pl-9`} placeholder="Search name, brand, color…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search wardrobe" />
          </div>
          <Button variant={showFilters || activeFilters ? "primary" : "outline"} onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters}>
            <SlidersHorizontal className="size-4" />
            <span className="hidden sm:inline">Filters</span>
            {activeFilters > 0 && <span className="text-xs">({activeFilters})</span>}
          </Button>
        </div>
        <div className="scrollbar-none -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:px-0">
          <Chip active={cat === "all"} onClick={() => setCat("all")}>All {items ? items.length : ""}</Chip>
          {CATEGORIES.map((c) => (
            <Chip key={c} active={cat === c} onClick={() => setCat(c)}>
              {CATEGORY_LABELS[c]} <span className="opacity-60">{counts[c]}</span>
            </Chip>
          ))}
        </div>
      </div>

      {showFilters && (
        <div className="animate-fade-up mb-6 grid gap-3 rounded-2xl border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
          <Select value={color} onChange={setColor} placeholder="Any color" options={COLORS.map((c) => ({ value: c.id, label: c.label }))} aria-label="Color" />
          <Select value={season} onChange={setSeason} placeholder="Any season" options={SEASONS.map((s) => ({ value: s, label: SEASON_LABELS[s] }))} aria-label="Season" />
          <Select value={occasion} onChange={setOccasion} placeholder="Any occasion" options={OCCASIONS.map((o) => ({ value: o.id, label: o.label }))} aria-label="Occasion" />
          <Select value={sort} onChange={(s) => setSort(s as Sort)} options={[
            { value: "newest", label: "Sort: Recently added" },
            { value: "name", label: "Sort: Name" },
            { value: "most-worn", label: "Sort: Most worn" },
            { value: "least-worn", label: "Sort: Least worn" },
            { value: "price", label: "Sort: Price" },
          ]} aria-label="Sort" />
          <div className="flex flex-wrap gap-1.5 sm:col-span-2 lg:col-span-4">
            <Chip active={favOnly} onClick={() => setFavOnly(!favOnly)}><Heart className="size-3" /> Favorites</Chip>
            <Chip active={availOnly} onClick={() => setAvailOnly(!availOnly)}>Available only</Chip>
            <Chip active={hidePlaceholders} onClick={() => setHidePlaceholders(!hidePlaceholders)}>Hide placeholders</Chip>
            {activeFilters > 0 && (
              <button className="ml-auto text-xs text-muted underline" onClick={() => { setColor(""); setSeason(""); setOccasion(""); setFavOnly(false); setAvailOnly(false); setHidePlaceholders(false); }}>
                Clear filters
              </button>
            )}
          </div>
        </div>
      )}

      {error ? (
        <Empty title="Couldn't load your wardrobe" body={error.message} />
      ) : isLoading ? (
        <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="aspect-[3/4]" />)}
        </div>
      ) : items?.length === 0 ? (
        <Empty icon={<Shirt className="size-8" />} title="Your wardrobe is empty" body="Photograph a few pieces to get started — or restore the sample wardrobe from Settings." action={<Button variant="primary" onClick={() => bulkRef.current?.click()}><ImagePlus className="size-4" /> Upload photos</Button>} />
      ) : filtered.length === 0 ? (
        <Empty title="Nothing matches" body="Try a different search or clear the filters." />
      ) : (
        <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {filtered.map((i) => <ItemCard key={i.id} item={i} href={`/wardrobe/${i.id}`} />)}
        </div>
      )}

      <Sheet open={adding} onClose={() => setAdding(false)} title="Add item" size="xl">
        <ItemForm
          initial={EMPTY_ITEM}
          submitLabel="Add to wardrobe"
          onCancel={() => setAdding(false)}
          onSubmit={async (v: ItemInput) => {
            await api.post("/api/items", v);
            await refreshAll();
            toast("Added to wardrobe");
            setAdding(false);
          }}
        />
      </Sheet>

      <Sheet open={!!current} onClose={() => setQueue([])} title={queue.length > 1 ? `Add details · ${queue.length} left` : "Add details"} size="xl">
        {current && (
          <ItemForm
            key={current.id}
            initial={{ ...toInput(current), name: "" }}
            submitLabel={queue.length > 1 ? "Save & next" : "Save"}
            cancelLabel="Skip"
            onCancel={() => setQueue((q) => q.slice(1))}
            onSubmit={async (v) => {
              await run(async () => {
                await api.patch(`/api/items/${current.id}`, v);
                await refreshAll();
                setQueue((q) => q.slice(1));
              }, "Saved");
            }}
          />
        )}
      </Sheet>
    </div>
  );
}
