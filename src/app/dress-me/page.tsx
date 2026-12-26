"use client";
import { useMemo, useState } from "react";
import { BookmarkPlus, Check, Sparkles } from "lucide-react";
import { FORMALITY_LABELS, OCCASIONS, OCCASION_BY_ID, SEASONS, SEASON_LABELS, STYLES, type OccasionId, type Season, type StyleId } from "@/lib/domain/taxonomy";
import type { DressMeSuggestion } from "@/lib/engine/dress-me";
import { api, prettyDate, refreshAll, todayLocal, useItems, usePrefs } from "@/lib/client/api";
import { OutfitBoard, resolveComponents } from "@/components/outfits/OutfitBoard";
import { ScoreRing } from "@/components/outfits/Score";
import { Button } from "@/components/ui/Button";
import { Chip, Field, Select, inputCls } from "@/components/ui/Field";
import { Badge, Empty, PageHeader, RuleBasedNote } from "@/components/ui/misc";
import { Segmented } from "@/components/wardrobe/ItemForm";
import { useAction } from "@/components/ui/Toast";

/** Simple keyword rules for the free-text destination (no AI). */
const KEYWORDS: [RegExp, OccasionId][] = [
  [/interview|board|client pitch|court|funeral/i, "business-professional"],
  [/wedding|gala|black tie|opera|formal/i, "formal-event"],
  [/office|work|meeting|conference|presentation/i, "business-casual"],
  [/date|dinner|anniversary|cocktail|wine bar/i, "date-night"],
  [/brunch|museum|gallery|lunch|drinks|bar|party|friends/i, "smart-casual"],
  [/concert|festival|skate|club|sneaker|street/i, "streetwear"],
  [/errand|grocer|gym|airport|flight|home|lounge|coffee/i, "lounge"],
  [/park|weekend|walk|beach|campus|class|movie/i, "everyday-casual"],
];
const interpret = (s: string): OccasionId | null => KEYWORDS.find(([re]) => re.test(s))?.[1] ?? null;

export default function DressMePage() {
  const { data: items } = useItems();
  const { data: prefs } = usePrefs();
  const run = useAction();
  const [destination, setDestination] = useState("");
  const [occasion, setOccasion] = useState<OccasionId | "">("");
  const [useFormality, setUseFormality] = useState(false);
  const [formality, setFormality] = useState(3);
  const [weatherMode, setWeatherMode] = useState<"season" | "temp">("season");
  const [season, setSeason] = useState<Season | "">("");
  const [temp, setTemp] = useState("");
  const [preferred, setPreferred] = useState("");
  const [style, setStyle] = useState<StyleId | "">("");
  const [results, setResults] = useState<DressMeSuggestion[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<Record<string, "worn" | "saved">>({});

  const byId = useMemo(() => new Map((items ?? []).map((i) => [i.id, i])), [items]);
  const inferred = !occasion && destination ? interpret(destination) : null;
  const unit = prefs?.temperatureUnit ?? "F";
  const tempF = temp === "" ? null : unit === "C" ? Number(temp) * 1.8 + 32 : Number(temp);
  const effectiveOccasion = occasion || inferred || null;

  const go = async () => {
    setLoading(true);
    setDone({});
    const res = await run(() =>
      api.post<{ results: DressMeSuggestion[] }>("/api/dress-me", {
        destination,
        occasion: effectiveOccasion,
        targetFormality: useFormality ? formality : null,
        season: weatherMode === "season" ? season || null : null,
        temperatureF: weatherMode === "temp" && tempF != null && !Number.isNaN(tempF) ? Math.max(-40, Math.min(130, tempF)) : null,
        preferredItemId: preferred || null,
        style: style || null,
      }),
    );
    setLoading(false);
    if (res) setResults(res.results);
  };

  const key = (s: DressMeSuggestion) => s.components.map((c) => c.itemId).join("+");
  const wear = (s: DressMeSuggestion) =>
    run(async () => {
      if (s.outfitId) await api.post(`/api/outfits/${s.outfitId}/wear`, { wornOn: todayLocal() });
      else await api.post("/api/wear", { wornOn: todayLocal(), components: s.components });
      await refreshAll();
      setDone((d) => ({ ...d, [key(s)]: "worn" }));
    }, "Logged as today's outfit");
  const save = (s: DressMeSuggestion) =>
    run(async () => {
      const label = effectiveOccasion ? OCCASION_BY_ID[effectiveOccasion]?.label : "Dress Me";
      await api.post("/api/outfits", { name: destination.trim() ? destination.trim().slice(0, 60) : `${label} pick`, occasion: effectiveOccasion, seasons: season ? [season] : [], components: s.components, source: "generated" });
      await refreshAll();
      setDone((d) => ({ ...d, [key(s)]: "saved" }));
    }, "Saved to My Outfits");

  const pickable = (items ?? []).filter((i) => !i.unavailable && i.category !== "accessories").sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div>
      <PageHeader title="Dress Me" subtitle="Tell me about today. I'll pull 3–5 complete outfits from what you own." />
      <div className="grid gap-8 lg:grid-cols-[360px_minmax(0,1fr)]">
        <form className="grid content-start gap-5 rounded-3xl border border-line bg-surface p-5 lg:sticky lg:top-8" onSubmit={(e) => { e.preventDefault(); go(); }}>
          <Field label="Where are you going?" hint={inferred ? `Reads as: ${OCCASION_BY_ID[inferred].label} (keyword match)` : undefined}>
            <input className={inputCls} value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Client lunch, date, office…" maxLength={200} />
          </Field>
          <Field label="Occasion">
            <Select value={occasion} onChange={(v) => setOccasion(v as OccasionId | "")} placeholder={inferred ? `Auto: ${OCCASION_BY_ID[inferred].label}` : "Any"} options={OCCASIONS.map((o) => ({ value: o.id, label: o.label }))} />
          </Field>
          <div>
            <label className="mb-2 flex items-center gap-2 text-xs font-medium tracking-wide text-muted uppercase">
              <input type="checkbox" checked={useFormality} onChange={(e) => setUseFormality(e.target.checked)} className="accent-[var(--accent)]" />
              Set formality {useFormality && <span className="normal-case">— {FORMALITY_LABELS[formality]}</span>}
            </label>
            {useFormality && <input type="range" min={1} max={5} step={1} value={formality} onChange={(e) => setFormality(Number(e.target.value))} className="w-full" aria-label="Formality" />}
          </div>
          <Field label="Weather">
            <Segmented value={weatherMode} onChange={setWeatherMode} options={[{ value: "season", label: "Season" }, { value: "temp", label: "Temperature" }]} />
          </Field>
          {weatherMode === "season" ? (
            <div className="-mt-2 flex flex-wrap gap-1.5">
              {SEASONS.map((s) => <Chip key={s} active={season === s} onClick={() => setSeason(season === s ? "" : s)}>{SEASON_LABELS[s]}</Chip>)}
            </div>
          ) : (
            <div className="-mt-2 flex items-center gap-2">
              <input className={inputCls} type="number" inputMode="numeric" value={temp} onChange={(e) => setTemp(e.target.value)} placeholder={unit === "F" ? "e.g. 55" : "e.g. 13"} aria-label={`Temperature in °${unit}`} />
              <span className="text-sm text-muted">°{unit}</span>
            </div>
          )}
          <Field label="Must include (optional)">
            <Select value={preferred} onChange={setPreferred} placeholder="No preference" options={pickable.map((i) => ({ value: i.id, label: i.name }))} />
          </Field>
          <Field label="Style">
            <div className="flex flex-wrap gap-1.5">
              {STYLES.map((s) => <Chip key={s.id} active={style === s.id} onClick={() => setStyle(style === s.id ? "" : s.id)}>{s.label}</Chip>)}
            </div>
          </Field>
          <Button type="submit" variant="primary" size="lg" loading={loading}>
            <Sparkles className="size-4" /> Dress me
          </Button>
          <RuleBasedNote>Favours your highly-rated outfits, skips unavailable pieces, and avoids things worn in the last {prefs?.repeatWindowDays ?? 7} days.</RuleBasedNote>
        </form>

        <div>
          {!results ? (
            <Empty icon={<Sparkles className="size-8" />} title="Ready when you are" body="Fill in as much or as little as you like, then hit Dress me." />
          ) : results.length === 0 ? (
            <Empty title="No complete outfits" body="Your wardrobe needs at least one top, bottom and pair of shoes that are available. Check unavailable items or loosen the filters." />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {results.map((s, i) => {
                const k = key(s);
                return (
                  <article key={k} className="animate-fade-up rounded-3xl bg-surface p-3" style={{ animationDelay: `${i * 60}ms` }}>
                    <OutfitBoard components={resolveComponents(s.components, byId)} compact />
                    <div className="mt-3 flex items-start gap-3 px-1">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-display text-xl leading-none">Option {i + 1}</span>
                          {s.kind === "saved" ? <Badge tone="good">Saved: {s.name}</Badge> : <Badge>New combination</Badge>}
                        </div>
                        {s.lastWorn && <p className="mt-1 text-[11px] text-muted">Last worn {prettyDate(s.lastWorn)}</p>}
                      </div>
                      <ScoreRing score={s.score.total} size={42} />
                    </div>
                    <p className="mt-2 px-1 text-xs leading-relaxed text-ink-2">{s.explanation}</p>
                    <div className="mt-3 flex gap-2 px-1 pb-1">
                      <Button variant={done[k] === "worn" ? "secondary" : "primary"} size="sm" onClick={() => wear(s)} disabled={done[k] === "worn"}>
                        <Check className="size-4" /> {done[k] === "worn" ? "Worn today" : "Wear today"}
                      </Button>
                      {s.kind === "generated" && (
                        <Button variant="outline" size="sm" onClick={() => save(s)} disabled={done[k] === "saved"}>
                          <BookmarkPlus className="size-4" /> {done[k] === "saved" ? "Saved" : "Save"}
                        </Button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
