"use client";
import { useRef, useState } from "react";
import clsx from "clsx";
import { Camera, Crop, ImagePlus, Trash2 } from "lucide-react";
import type { ClothingItem } from "@/lib/domain/models";
import type { ItemInput } from "@/lib/domain/validation";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  FITS,
  FORMALITY_LABELS,
  MATERIALS,
  OCCASIONS,
  PATTERNS,
  SEASONS,
  SEASON_LABELS,
  SUBCATEGORY_BY_ID,
  subcategoriesFor,
  type Category,
} from "@/lib/domain/taxonomy";
import { uploadPhoto } from "@/lib/client/api";
import { Field, MultiChips, Select, inputCls } from "../ui/Field";
import { Button } from "../ui/Button";
import { useToast } from "../ui/Toast";
import { ColorPicker } from "./ColorPicker";
import { ItemImage } from "./ItemImage";
import { PhotoEditor } from "./PhotoEditor";

export const EMPTY_ITEM: ItemInput = {
  name: "",
  category: "tops",
  subcategory: "t-shirt",
  primaryColor: "black",
  secondaryColor: null,
  pattern: "solid",
  material: "cotton",
  fit: "regular",
  formality: 2,
  seasons: ["spring", "summer", "autumn"],
  occasions: ["everyday-casual"],
  brand: null,
  purchasePrice: null,
  purchaseDate: null,
  wearCount: 0,
  notes: null,
  favorite: false,
  unavailable: false,
  imageUrl: null,
};

export function toInput(i: ClothingItem): ItemInput {
  const { name, category, subcategory, primaryColor, secondaryColor, pattern, material, fit, formality, seasons, occasions, brand, purchasePrice, purchaseDate, wearCount, notes, favorite, unavailable, imageUrl } = i;
  return { name, category, subcategory, primaryColor, secondaryColor, pattern, material, fit, formality, seasons, occasions, brand, purchasePrice, purchaseDate, wearCount, notes, favorite, unavailable, imageUrl };
}

export function ItemForm({ initial, onSubmit, submitLabel = "Save", onCancel, cancelLabel = "Cancel", extraActions }: { initial: ItemInput; onSubmit: (v: ItemInput) => Promise<unknown>; submitLabel?: string; onCancel?: () => void; cancelLabel?: string; extraActions?: React.ReactNode }) {
  const [v, setV] = useState<ItemInput>(initial);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const set = <K extends keyof ItemInput>(k: K, val: ItemInput[K]) => setV((p) => ({ ...p, [k]: val }));

  const changeCategory = (c: Category) => {
    const sub = subcategoriesFor(c)[0];
    setV((p) => ({ ...p, category: c, subcategory: sub.id, formality: sub.formality }));
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setUploading(true);
    try {
      set("imageUrl", await uploadPhoto(f, f.name));
    } catch (e) {
      toast(e instanceof Error ? e.message : "Upload failed", "error");
    } finally {
      setUploading(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!v.name.trim()) return setError("Give the item a name");
    setError(null);
    setSaving(true);
    try {
      await onSubmit({ ...v, name: v.name.trim(), brand: v.brand?.trim() || null, notes: v.notes?.trim() || null });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-6 md:grid-cols-[minmax(0,300px)_1fr] md:gap-10">
      {/* Photo */}
      <div className="md:sticky md:top-6 md:self-start">
        <ItemImage item={{ ...v, imageUrl: v.imageUrl }} className="aspect-[3/4] w-full rounded-3xl" />
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => camRef.current?.click()} loading={uploading}>
            <Camera className="size-4" /> Camera
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => fileRef.current?.click()} disabled={uploading}>
            <ImagePlus className="size-4" /> {v.imageUrl ? "Replace" : "Upload"}
          </Button>
          {v.imageUrl && (
            <>
              <Button type="button" size="sm" variant="outline" onClick={() => setEditing(true)}>
                <Crop className="size-4" /> Crop
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => set("imageUrl", null)}>
                <Trash2 className="size-4" /> Remove
              </Button>
            </>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
        <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
        {v.imageUrl && <PhotoEditor src={v.imageUrl} open={editing} onClose={() => setEditing(false)} onSaved={(url) => set("imageUrl", url)} />}
        <p className="mt-3 text-xs text-muted">Attributes are entered manually. Automatic detection from photos (AI) is planned but not built yet.</p>
      </div>

      {/* Attributes */}
      <div className="grid gap-5">
        <Field label="Name">
          <input className={inputCls} value={v.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Navy oxford shirt" maxLength={120} autoFocus={!initial.name} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category">
            <Select value={v.category} onChange={(c) => changeCategory(c as Category)} options={CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))} />
          </Field>
          <Field label="Type">
            <Select value={v.subcategory} onChange={(s) => setV((p) => ({ ...p, subcategory: s, formality: SUBCATEGORY_BY_ID[s]?.formality ?? p.formality }))} options={subcategoriesFor(v.category).map((s) => ({ value: s.id, label: s.label }))} />
          </Field>
        </div>
        <Field label="Primary color">
          <ColorPicker value={v.primaryColor} onChange={(c) => c && set("primaryColor", c)} />
        </Field>
        <Field label="Secondary color">
          <ColorPicker value={v.secondaryColor ?? null} onChange={(c) => set("secondaryColor", c)} allowNone />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Pattern">
            <Select value={v.pattern} onChange={(x) => set("pattern", x)} options={PATTERNS.map((p) => ({ value: p.id, label: p.label }))} />
          </Field>
          <Field label="Material">
            <Select value={v.material} onChange={(x) => set("material", x)} options={MATERIALS.map((m) => ({ value: m.id, label: m.label }))} />
          </Field>
        </div>
        <Field label="Fit">
          <Segmented value={v.fit} onChange={(f) => set("fit", f)} options={FITS.map((f) => ({ value: f, label: f[0].toUpperCase() + f.slice(1) }))} />
        </Field>
        <Field label={`Formality — ${FORMALITY_LABELS[v.formality]}`}>
          <Segmented value={String(v.formality)} onChange={(f) => set("formality", Number(f))} options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: String(n) }))} />
        </Field>
        <Field label="Seasons">
          <MultiChips value={v.seasons} onChange={(s) => set("seasons", s)} options={SEASONS.map((s) => ({ value: s, label: SEASON_LABELS[s] }))} />
        </Field>
        <Field label="Occasions">
          <MultiChips value={v.occasions} onChange={(s) => set("occasions", s)} options={OCCASIONS.map((o) => ({ value: o.id, label: o.label }))} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Brand">
            <input className={inputCls} value={v.brand ?? ""} onChange={(e) => set("brand", e.target.value)} maxLength={80} />
          </Field>
          <Field label="Purchase price (USD)">
            <input className={inputCls} type="number" min={0} step="0.01" inputMode="decimal" value={v.purchasePrice ?? ""} onChange={(e) => set("purchasePrice", e.target.value === "" ? null : Math.max(0, Number(e.target.value)))} />
          </Field>
          <Field label="Purchase date">
            <input className={inputCls} type="date" value={v.purchaseDate ?? ""} onChange={(e) => set("purchaseDate", e.target.value || null)} />
          </Field>
          <Field label="Times worn">
            <input className={inputCls} type="number" min={0} step={1} inputMode="numeric" value={v.wearCount ?? 0} onChange={(e) => set("wearCount", Math.max(0, Math.floor(Number(e.target.value) || 0)))} />
          </Field>
        </div>
        <Field label="Notes">
          <textarea className={clsx(inputCls, "min-h-20")} value={v.notes ?? ""} onChange={(e) => set("notes", e.target.value)} maxLength={2000} />
        </Field>
        <div className="flex flex-wrap gap-5">
          <Toggle label="Favorite" checked={!!v.favorite} onChange={(b) => set("favorite", b)} />
          <Toggle label="Temporarily unavailable" hint="At the cleaner, lent out…" checked={!!v.unavailable} onChange={(b) => set("unavailable", b)} />
        </div>
        {error && <p className="rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger" role="alert">{error}</p>}
        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-5">
          <Button type="submit" variant="primary" size="lg" loading={saving} disabled={uploading}>{submitLabel}</Button>
          {onCancel && <Button type="button" variant="ghost" size="lg" onClick={onCancel}>{cancelLabel}</Button>}
          <div className="ml-auto flex gap-2">{extraActions}</div>
        </div>
      </div>
    </form>
  );
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="inline-flex w-full rounded-full bg-surface-2 p-1" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={clsx("h-8 flex-1 rounded-full px-2 text-xs font-medium transition", value === o.value ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (b: boolean) => void; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-3">
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className={clsx("relative h-6 w-10 shrink-0 rounded-full transition", checked ? "bg-accent" : "bg-line")}>
        <span className={clsx("absolute top-0.5 size-5 rounded-full bg-surface shadow transition-all", checked ? "left-[18px]" : "left-0.5")} />
      </button>
      <span className="text-sm">
        {label}
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
    </label>
  );
}
