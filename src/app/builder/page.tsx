"use client";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eraser, Save, Shuffle, Sparkles, Wand2 } from "lucide-react";
import type { ClothingItem, OutfitWithItems } from "@/lib/domain/models";
import { OCCASIONS, SEASONS, SEASON_LABELS, defaultSlot, type OccasionId, type Season, type Slot } from "@/lib/domain/taxonomy";
import type { GeneratedOutfit, ScoreResult } from "@/lib/engine/types";
import { api, refreshAll, useItems, usePrefs } from "@/lib/client/api";
import { OutfitBoard, resolveComponents } from "@/components/outfits/OutfitBoard";
import { ScoreBreakdownBars, ScoreRing } from "@/components/outfits/Score";
import { ItemPicker } from "@/components/wardrobe/ItemPicker";
import { Button } from "@/components/ui/Button";
import { Field, MultiChips, Select, inputCls } from "@/components/ui/Field";
import { PageHeader, RuleBasedNote, Section, Skeleton, Stars } from "@/components/ui/misc";
import { Sheet } from "@/components/ui/Sheet";
import { useAction, useToast } from "@/components/ui/Toast";
import { Toggle } from "@/components/wardrobe/ItemForm";

type Comp = { itemId: string; slot: Slot };
const SINGLE: Slot[] = ["outerwear", "layer", "base", "bottom", "shoes"];

export default function BuilderPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <Builder />
    </Suspense>
  );
}

function Builder() {
  const params = useSearchParams();
  const router = useRouter();
  const { data: items } = useItems();
  const { data: prefs } = usePrefs();
  const toast = useToast();
  const run = useAction();

  const [comps, setComps] = useState<Comp[]>([]);
  const [locked, setLocked] = useState<Set<Slot>>(new Set());
  const [occasion, setOccasion] = useState<OccasionId | "">("");
  const [season, setSeason] = useState<Season | "">("");
  const [score, setScore] = useState<(ScoreResult & { explanation: string }) | null>(null);
  const [picker, setPicker] = useState<Slot | null>(null);
  const [suggestions, setSuggestions] = useState<GeneratedOutfit[] | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [editing, setEditing] = useState<OutfitWithItems | null>(null);
  const shuffleIdx = useRef(0);

  const byId = useMemo(() => new Map((items ?? []).map((i) => [i.id, i])), [items]);

  // Load ?outfit=<id> for editing, or ?lock=<itemId> to build around an item.
  const loadedKey = useRef<string | null>(null);
  useEffect(() => {
    if (!items) return;
    const outfitId = params.get("outfit");
    const lockId = params.get("lock");
    const key = `${outfitId}|${lockId}`;
    if (loadedKey.current === key) return;
    loadedKey.current = key;
    if (outfitId) {
      api.get<OutfitWithItems>(`/api/outfits/${outfitId}`).then((o) => {
        setEditing(o);
        setComps(o.components.map((c) => ({ itemId: c.itemId, slot: c.slot })));
        setOccasion(o.occasion ?? "");
        setSeason(o.seasons.length === 1 ? o.seasons[0] : "");
        setLocked(new Set());
      }, (e) => toast(e.message, "error"));
    } else if (lockId && byId.get(lockId)) {
      const it = byId.get(lockId)!;
      const slot = defaultSlot(it.category, it.subcategory);
      setEditing(null);
      setComps([{ itemId: it.id, slot }]);
      setLocked(new Set(slot === "accessory" ? [] : [slot]));
    }
  }, [items, params, byId, toast]);

  // Live score
  useEffect(() => {
    if (!comps.length) return setScore(null);
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch("/api/engine/score", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ components: comps, occasion: occasion || null, season: season || null }), signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((s) => s && setScore(s))
        .catch(() => {});
    }, 150);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [comps, occasion, season, prefs?.weights]);

  const place = (item: ClothingItem, slot: Slot) => {
    setComps((cs) => {
      let next = cs.filter((c) => c.itemId !== item.id);
      if (SINGLE.includes(slot)) next = next.filter((c) => c.slot !== slot);
      return [...next, { itemId: item.id, slot }];
    });
    setPicker(null);
  };
  const remove = (slot: Slot, itemId: string) => {
    setComps((cs) => cs.filter((c) => !(c.slot === slot && c.itemId === itemId)));
    setLocked((l) => {
      const n = new Set(l);
      n.delete(slot);
      return n;
    });
  };
  const toggleLock = (slot: Slot) =>
    setLocked((l) => {
      const n = new Set(l);
      if (n.has(slot)) n.delete(slot);
      else n.add(slot);
      return n;
    });

  const suggest = useCallback(async () => {
    setSuggesting(true);
    const lockedComps = comps.filter((c) => locked.has(c.slot));
    const res = await run(() =>
      api.post<{ results: GeneratedOutfit[] }>("/api/engine/generate", { locked: lockedComps, occasion: occasion || null, season: season || null, count: 8 }),
    );
    setSuggesting(false);
    if (!res) return null;
    setSuggestions(res.results);
    shuffleIdx.current = 0;
    if (!res.results.length) toast("No complete outfits possible — add bottoms and shoes to your wardrobe", "error");
    return res.results;
  }, [comps, locked, occasion, season, run, toast]);

  const apply = (g: GeneratedOutfit) => {
    // Locks follow the item: a locked mid-layer may move between the Top and Layer slots.
    const lockedIds = new Set(comps.filter((c) => locked.has(c.slot)).map((c) => c.itemId));
    setComps(g.components);
    setLocked(new Set(g.components.filter((c) => lockedIds.has(c.itemId) && c.slot !== "accessory").map((c) => c.slot)));
  };

  const shuffle = async () => {
    const list = suggestions && suggestions.length > 1 ? suggestions : await suggest();
    if (!list?.length) return;
    shuffleIdx.current = (shuffleIdx.current + 1) % list.length;
    apply(list[shuffleIdx.current]);
  };

  const board = resolveComponents(comps, byId);
  const allowedEmpty: Slot[] = ["base", "bottom", "shoes", ...((comps.some((c) => c.slot === "layer") ? [] : ["layer"]) as Slot[]), ...((comps.some((c) => c.slot === "outerwear") ? [] : ["outerwear"]) as Slot[])];

  return (
    <div>
      <PageHeader
        title={editing ? "Edit outfit" : "Outfit Builder"}
        subtitle={editing ? editing.name : "Tap a slot to choose a piece. Lock pieces, then let the rules fill in the rest."}
        actions={
          <>
            {comps.length > 0 && (
              <Button variant="ghost" onClick={() => { setComps([]); setLocked(new Set()); setEditing(null); setSuggestions(null); router.replace("/builder"); }}>
                <Eraser className="size-4" /> Clear
              </Button>
            )}
            <Button variant="primary" onClick={() => setSaveOpen(true)} disabled={!comps.length}>
              <Save className="size-4" /> {editing ? "Save changes" : "Save outfit"}
            </Button>
          </>
        }
      />

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div>
          <div className="mb-4 grid grid-cols-2 gap-2 sm:max-w-md">
            <Select value={occasion} onChange={(v) => setOccasion(v as OccasionId | "")} placeholder="Any occasion" options={OCCASIONS.map((o) => ({ value: o.id, label: o.label }))} aria-label="Occasion" />
            <Select value={season} onChange={(v) => setSeason(v as Season | "")} placeholder="Any season" options={SEASONS.map((s) => ({ value: s, label: SEASON_LABELS[s] }))} aria-label="Season" />
          </div>
          {!items ? (
            <Skeleton className="aspect-[4/5] max-w-xl" />
          ) : (
            <div className="max-w-xl rounded-[2rem] bg-surface p-3 md:p-5">
              <OutfitBoard components={board} interactive={{ onPick: setPicker, onRemove: remove, onToggleLock: toggleLock, locked, showEmpty: allowedEmpty }} />
            </div>
          )}
          <div className="mt-4 flex max-w-xl flex-wrap gap-2">
            <Button variant="outline" onClick={suggest} loading={suggesting}>
              <Wand2 className="size-4" /> {locked.size ? `Suggest around ${locked.size} locked` : "Suggest outfits"}
            </Button>
            <Button variant="outline" onClick={shuffle} disabled={suggesting}>
              <Shuffle className="size-4" /> Shuffle
            </Button>
          </div>
        </div>

        <aside className="max-w-xl xl:sticky xl:top-8 xl:max-w-none xl:self-start">
          <div className="rounded-3xl border border-line bg-surface p-5">
            <div className="flex items-center gap-4">
              <ScoreRing score={score?.total ?? null} size={64} />
              <div className="min-w-0">
                <p className="text-sm font-medium">Compatibility estimate</p>
                <p className="text-xs text-muted">{score?.incomplete.length ? `Add ${score.incomplete.join(", ")} to complete the look` : comps.length ? "Updated live as you build" : "Add pieces to see a score"}</p>
              </div>
            </div>
            {score && (
              <>
                <ScoreBreakdownBars breakdown={score.breakdown} weights={prefs?.weights} className="mt-5" />
                <p className="mt-4 text-sm leading-relaxed text-ink-2">{score.explanation}</p>
                {score.notes.filter((n) => n.impact < 0).length > 0 && (
                  <ul className="mt-3 space-y-1 text-xs text-muted">
                    {score.notes.filter((n) => n.impact < 0).slice(0, 4).map((n, i) => <li key={i}>– {n.text}</li>)}
                  </ul>
                )}
              </>
            )}
            <div className="mt-5 border-t border-line pt-4">
              <RuleBasedNote />
            </div>
          </div>
        </aside>
      </div>

      {suggestions && suggestions.length > 0 && (
        <Section title={`Suggestions · ${suggestions.length}`} className="mt-12">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
            {suggestions.map((g) => (
              <button key={g.key} type="button" onClick={() => apply(g)} className="group animate-fade-up rounded-3xl bg-surface p-3 text-left transition hover:shadow-lg">
                <OutfitBoard components={resolveComponents(g.components, byId)} compact />
                <div className="mt-3 flex items-start gap-3">
                  <ScoreRing score={g.score.total} size={40} />
                  <p className="line-clamp-3 text-xs text-muted">{g.explanation}</p>
                </div>
                <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium opacity-0 transition group-hover:opacity-100">
                  <Sparkles className="size-3" /> Use this
                </span>
              </button>
            ))}
          </div>
        </Section>
      )}

      <ItemPicker open={!!picker} slot={picker} items={items ?? []} onClose={() => setPicker(null)} onPick={(i) => picker && place(i, picker)} selectedId={comps.find((c) => c.slot === picker)?.itemId} />

      <SaveOutfitSheet
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        editing={editing}
        defaults={{ occasion, season }}
        onSave={async (meta, asNew) => {
          const body = { ...meta, components: comps };
          const saved = editing && !asNew ? await api.patch<OutfitWithItems>(`/api/outfits/${editing.id}`, body) : await api.post<OutfitWithItems>("/api/outfits", { ...body, source: suggestions ? "generated" : "manual" });
          await refreshAll();
          setEditing(saved);
          setSaveOpen(false);
          toast(editing && !asNew ? "Outfit updated" : "Outfit saved");
          router.replace(`/builder?outfit=${saved.id}`);
          loadedKey.current = `${saved.id}|null`;
        }}
      />
    </div>
  );
}

type Meta = { name: string; occasion: OccasionId | null; seasons: Season[]; rating: number; favorite: boolean; notes: string | null };

function SaveOutfitSheet({ open, onClose, editing, defaults, onSave }: { open: boolean; onClose: () => void; editing: OutfitWithItems | null; defaults: { occasion: string; season: string }; onSave: (m: Meta, asNew: boolean) => Promise<void> }) {
  const [m, setM] = useState<Meta>({ name: "", occasion: null, seasons: [], rating: 0, favorite: false, notes: null });
  const [busy, setBusy] = useState<"save" | "new" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    setErr(null);
    setM(
      editing
        ? { name: editing.name, occasion: editing.occasion, seasons: editing.seasons, rating: editing.rating, favorite: editing.favorite, notes: editing.notes }
        : { name: "", occasion: (defaults.occasion || null) as OccasionId | null, seasons: defaults.season ? [defaults.season as Season] : [], rating: 0, favorite: false, notes: null },
    );
  }, [open, editing, defaults.occasion, defaults.season]);
  const go = async (asNew: boolean) => {
    if (!m.name.trim()) return setErr("Name the outfit");
    setBusy(asNew ? "new" : "save");
    try {
      await onSave({ ...m, name: m.name.trim() }, asNew);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(null);
    }
  };
  return (
    <Sheet open={open} onClose={onClose} title={editing ? "Save outfit" : "Name this outfit"} footer={
      <div className="flex flex-wrap justify-end gap-2">
        {editing && <Button variant="outline" onClick={() => go(true)} loading={busy === "new"}>Save as new</Button>}
        <Button variant="primary" onClick={() => go(false)} loading={busy === "save"}>{editing ? "Save changes" : "Save outfit"}</Button>
      </div>
    }>
      <div className="grid gap-4">
        <Field label="Name">
          <input className={inputCls} value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} placeholder="e.g. Friday office" maxLength={120} autoFocus />
        </Field>
        <Field label="Occasion">
          <Select value={m.occasion ?? ""} onChange={(v) => setM({ ...m, occasion: (v || null) as OccasionId | null })} placeholder="None" options={OCCASIONS.map((o) => ({ value: o.id, label: o.label }))} />
        </Field>
        <Field label="Seasons">
          <MultiChips value={m.seasons} onChange={(s) => setM({ ...m, seasons: s })} options={SEASONS.map((s) => ({ value: s, label: SEASON_LABELS[s] }))} />
        </Field>
        <Field label="Your rating">
          <Stars value={m.rating} onChange={(r) => setM({ ...m, rating: r })} />
        </Field>
        <Toggle label="Favorite" checked={m.favorite} onChange={(b) => setM({ ...m, favorite: b })} />
        <Field label="Notes">
          <textarea className={`${inputCls} min-h-16`} value={m.notes ?? ""} onChange={(e) => setM({ ...m, notes: e.target.value || null })} maxLength={2000} />
        </Field>
        {err && <p className="text-sm text-danger" role="alert">{err}</p>}
      </div>
    </Sheet>
  );
}
