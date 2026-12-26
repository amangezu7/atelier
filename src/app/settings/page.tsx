"use client";
import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { DEFAULT_WEIGHTS, type EngineWeights, type StylingPreferences } from "@/lib/domain/models";
import { STYLES, type StyleId } from "@/lib/domain/taxonomy";
import { api, refreshAll, usePrefs } from "@/lib/client/api";
import { Button } from "@/components/ui/Button";
import { Field, MultiChips } from "@/components/ui/Field";
import { PageHeader, Section, Skeleton } from "@/components/ui/misc";
import { Segmented, Toggle } from "@/components/wardrobe/ItemForm";
import { AccountSection } from "@/components/AccountSection";
import { ColorMulti } from "@/components/wardrobe/ColorMulti";
import { useAction, useToast } from "@/components/ui/Toast";
import { useConfirm } from "@/components/ui/Confirm";

const DIMS: { key: keyof EngineWeights; label: string }[] = [
  { key: "color", label: "Color harmony & contrast" },
  { key: "fit", label: "Fit, silhouette & proportion" },
  { key: "formality", label: "Formality & occasion" },
  { key: "material", label: "Material & texture" },
  { key: "season", label: "Seasonal appropriateness" },
];

export default function SettingsPage() {
  const { data: prefs, mutate } = usePrefs();
  const [p, setP] = useState<StylingPreferences | null>(null);
  const [saving, setSaving] = useState(false);
  const run = useAction();
  const toast = useToast();
  const confirm = useConfirm();
  useEffect(() => { if (prefs) setP(prefs); }, [prefs]);

  if (!p) return <Skeleton className="h-96" />;
  const total = Object.values(p.weights).reduce((a, b) => a + b, 0) || 1;
  const save = async () => {
    setSaving(true);
    await run(async () => {
      const { weights, favoriteColors, avoidColors, preferredStyles, temperatureUnit, repeatWindowDays, includePlaceholders } = p;
      await api.put("/api/preferences", { weights, favoriteColors, avoidColors, preferredStyles, temperatureUnit, repeatWindowDays, includePlaceholders });
      await mutate();
      await refreshAll();
    }, "Preferences saved");
    setSaving(false);
  };
  const admin = async (action: string, q: { title: string; body: string; confirm: string; danger?: boolean }) => {
    if (!(await confirm(q))) return;
    const r = await run(() => api.post<{ message: string }>("/api/admin", { action }));
    if (r) {
      await refreshAll();
      toast(r.message);
    }
  };

  return (
    <div className="max-w-3xl">
      <PageHeader title="Settings" actions={<Button variant="primary" onClick={save} loading={saving}>Save preferences</Button>} />

      <AccountSection />

      <Section title="Scoring weights">
        <p className="mb-4 text-sm text-muted">How much each dimension counts toward an outfit&apos;s compatibility estimate. Weights are normalised, so they don&apos;t need to add to 100.</p>
        <div className="grid gap-4 rounded-2xl bg-surface p-5">
          {DIMS.map((d) => (
            <div key={d.key} className="grid grid-cols-[1fr_3.5rem] items-center gap-x-4 gap-y-1 sm:grid-cols-[14rem_1fr_3.5rem]">
              <span className="text-sm">{d.label}</span>
              <input type="range" min={0} max={60} value={p.weights[d.key]} onChange={(e) => setP({ ...p, weights: { ...p.weights, [d.key]: Number(e.target.value) } })} className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto" aria-label={d.label} />
              <span className="text-right text-sm tabular-nums">{Math.round((p.weights[d.key] / total) * 100)}%</span>
            </div>
          ))}
          <button className="justify-self-start text-xs text-muted underline" onClick={() => setP({ ...p, weights: { ...DEFAULT_WEIGHTS } })}>Reset to 30 / 25 / 20 / 15 / 10</button>
        </div>
      </Section>

      <Section title="Taste">
        <div className="grid gap-5 rounded-2xl bg-surface p-5">
          <Field label="Colors you love (boosts recommendations)"><ColorMulti value={p.favoriteColors} onChange={(v) => setP({ ...p, favoriteColors: v })} /></Field>
          <Field label="Colors to avoid"><ColorMulti value={p.avoidColors} onChange={(v) => setP({ ...p, avoidColors: v })} /></Field>
          <Field label="Preferred styles (used by gap analysis)"><MultiChips value={p.preferredStyles} onChange={(v) => setP({ ...p, preferredStyles: v as StyleId[] })} options={STYLES.map((s) => ({ value: s.id, label: s.label }))} /></Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Temperature unit"><Segmented value={p.temperatureUnit} onChange={(v) => setP({ ...p, temperatureUnit: v })} options={[{ value: "F", label: "°F" }, { value: "C", label: "°C" }]} /></Field>
            <Field label={`Avoid repeats within ${p.repeatWindowDays} days`}>
              <input type="range" min={0} max={30} value={p.repeatWindowDays} onChange={(e) => setP({ ...p, repeatWindowDays: Number(e.target.value) })} className="w-full" aria-label="Repeat window in days" />
            </Field>
          </div>
          <Toggle label="Use placeholder items in recommendations" hint="Off = Dress Me, suggestions and gap analysis only use garments you actually own." checked={p.includePlaceholders} onChange={(b) => setP({ ...p, includePlaceholders: b })} />
        </div>
      </Section>

      <Section title="Sample data">
        <div className="grid gap-3 rounded-2xl bg-surface p-5 text-sm">
          <p className="text-muted">The starter wardrobe has your 20 photographed tops plus 11 illustrated placeholders (bottoms, shoes, belts) so outfits can be built. Placeholders are not real garments.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => admin("remove-placeholders", { title: "Remove placeholder items?", body: "All illustrated placeholders are deleted and removed from outfits. Outfits left empty are deleted.", confirm: "Remove" })}>Remove placeholders</Button>
            <Button variant="outline" onClick={() => admin("remove-sample-outfits", { title: "Remove sample outfits?", body: "Deletes the outfits that came with the sample data. Your own outfits stay.", confirm: "Remove" })}>Remove sample outfits</Button>
            <Button variant="outline" onClick={() => admin("restore-samples", { title: "Restore sample data?", body: "Re-adds any missing sample items and outfits. Nothing of yours is changed.", confirm: "Restore" })}>Restore samples</Button>
          </div>
        </div>
      </Section>

      <Section title="Your data">
        <div className="flex flex-wrap gap-2 rounded-2xl bg-surface p-5">
          <a href="/api/export" className="inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium hover:bg-surface-2"><Download className="size-4" /> Export JSON</a>
          <Button variant="danger" onClick={() => admin("clear-all", { title: "Delete everything?", body: "Permanently deletes every item, uploaded photo, outfit, wear entry and wishlist item. This cannot be undone. Export first if you want a copy.", confirm: "Delete everything", danger: true })}>Delete all wardrobe data</Button>
        </div>
      </Section>

      <Section title="AI features">
        <div className="rounded-2xl bg-surface p-5 text-sm">
          <p className="text-muted">Nothing in this version uses AI. All scoring, suggestions and gap analysis are rule-based. These are designed for but <strong className="font-medium text-ink">not implemented</strong>:</p>
          <ul className="mt-3 grid gap-1.5 text-muted sm:grid-cols-2">
            {["Attribute detection from photos", "Background removal", "Stylist chat", "Virtual try-on", "Weather-aware picks", "Calendar & travel packing"].map((f) => (
              <li key={f} className="flex items-center gap-2"><span className="size-1.5 rounded-full bg-line" />{f} — not available</li>
            ))}
          </ul>
        </div>
      </Section>
    </div>
  );
}
