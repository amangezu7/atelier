"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { AlertTriangle, BookmarkPlus, Check, CircleDot, PackagePlus, RotateCcw, ShoppingBag, Trash2 } from "lucide-react";
import type { WishlistItem } from "@/lib/domain/models";
import { CATEGORY_LABELS, COLOR_BY_ID, OCCASION_BY_ID, SEASON_LABELS, SUBCATEGORY_BY_ID } from "@/lib/domain/taxonomy";
import { CANDIDATES, type GapReport, type Recommendation } from "@/lib/engine/gaps";
import { api, useApi, money, refreshAll, useItems, useWishlist } from "@/lib/client/api";
import { OutfitBoard, resolveComponents } from "@/components/outfits/OutfitBoard";
import { ScoreRing } from "@/components/outfits/Score";
import { Button, IconButton } from "@/components/ui/Button";
import { Badge, Empty, PageHeader, RuleBasedNote, Section, Skeleton } from "@/components/ui/misc";
import { Sheet } from "@/components/ui/Sheet";
import { EMPTY_ITEM, ItemForm } from "@/components/wardrobe/ItemForm";
import { useAction, useToast } from "@/components/ui/Toast";
import { useConfirm } from "@/components/ui/Confirm";

const prioTone = { high: "danger", medium: "warn", low: "neutral" } as const;

export default function ShoppingPage() {
  const { data: report, isLoading, error, mutate } = useApi<GapReport>("/api/gaps");
  const { data: wishlist } = useWishlist();
  const { data: items } = useItems();
  const run = useAction();
  const toast = useToast();
  const confirm = useConfirm();
  const [adding, setAdding] = useState<WishlistItem | null>(null);
  const byId = useMemo(() => new Map((items ?? []).map((i) => [i.id, i])), [items]);
  const onList = new Set((wishlist ?? []).filter((w) => w.status === "wanted").map((w) => w.recommendationKey));

  const addToWishlist = (r: Recommendation) =>
    run(async () => {
      await api.post("/api/wishlist", { title: r.title, category: r.category, subcategory: r.subcategory, color: r.color, fit: r.fit, reason: r.reason, priceLow: r.priceLow, priceHigh: r.priceHigh, priority: r.priority, recommendationKey: r.key });
      await refreshAll();
    }, "Added to wishlist");

  const wanted = (wishlist ?? []).filter((w) => w.status === "wanted");
  const purchased = (wishlist ?? []).filter((w) => w.status === "purchased");

  return (
    <div>
      <PageHeader title="Shopping & Gaps" subtitle="What would most improve the wardrobe you already have." actions={<Button variant="outline" onClick={() => mutate()} loading={isLoading}><RotateCcw className="size-4" /> Re-analyse</Button>} />
      <div className="mb-8"><RuleBasedNote>Recommendations come from a catalogue of versatile staples tested against what you own. Outfit counts are estimates; prices are rough retail ranges, not quotes.</RuleBasedNote></div>

      {error ? (
        <Empty title="Analysis failed" body={error.message} />
      ) : !report ? (
        <div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-64" /><Skeleton className="h-64" /></div>
      ) : (
        <>
          {/* Overview */}
          <div className="mb-10 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Items analysed" value={report.itemCount} />
            <Stat label="Viable combinations" value={report.viableOutfits} hint="score ≥ 75" />
            <Stat label="Occasions covered" value={`${report.occasionCoverage.filter((o) => o.viable > 0).length}/${report.occasionCoverage.length}`} />
            <Stat label="Wishlist" value={wanted.length} hint={`${purchased.length} purchased`} />
          </div>

          {report.insights.length > 0 && (
            <Section title="What we noticed">
              <div className="grid gap-2 md:grid-cols-2">
                {report.insights.map((ins, i) => (
                  <div key={i} className="flex gap-3 rounded-2xl bg-surface p-4">
                    {ins.severity === "high" ? <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" /> : <CircleDot className={clsx("mt-0.5 size-4 shrink-0", ins.severity === "medium" ? "text-warn" : "text-muted")} />}
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{ins.title}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted">{ins.detail}</p>
                      {ins.itemIds && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {ins.itemIds.slice(0, 6).map((id) => byId.get(id) && <Link key={id} href={`/wardrobe/${id}`} className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] hover:bg-line">{byId.get(id)!.name}</Link>)}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          )}

          <Section title="Recommended purchases">
            {report.recommendations.length === 0 ? (
              <Empty title="No clear gaps" body="Every staple in the catalogue is either owned or wouldn't add viable outfits. Nice work." />
            ) : (
              <div className="grid gap-5 lg:grid-cols-2">
                {report.recommendations.map((r, idx) => (
                  <article key={r.key} className="animate-fade-up rounded-3xl bg-surface p-4 md:p-5">
                    <div className="flex items-start gap-4">
                      <div className="grid size-14 shrink-0 place-items-center rounded-2xl ring-1 ring-black/10 dark:ring-white/25" style={{ background: COLOR_BY_ID[r.color]?.hex }} aria-hidden />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs text-muted tabular-nums">#{idx + 1}</span>
                          <h3 className="font-medium">{r.title}</h3>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          <Badge tone={prioTone[r.priority]}>{r.priority} priority</Badge>
                          <Badge>{CATEGORY_LABELS[r.category]}</Badge>
                          <Badge>{r.fit} fit</Badge>
                        </div>
                      </div>
                      <Button size="sm" variant={onList.has(r.key) ? "secondary" : "outline"} disabled={onList.has(r.key)} onClick={() => addToWishlist(r)}>
                        {onList.has(r.key) ? <Check className="size-4" /> : <BookmarkPlus className="size-4" />}
                        <span className="hidden sm:inline">{onList.has(r.key) ? "On wishlist" : "Wishlist"}</span>
                      </Button>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-ink-2">{r.reason}</p>
                    <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-xl bg-surface-2 px-2 py-2"><dt className="text-[10px] tracking-wide text-muted uppercase">New outfits</dt><dd className="font-semibold tabular-nums">~{r.newOutfits}</dd></div>
                      <div className="rounded-xl bg-surface-2 px-2 py-2"><dt className="text-[10px] tracking-wide text-muted uppercase">Est. price</dt><dd className="font-semibold tabular-nums">{money(r.priceLow)}–{money(r.priceHigh)}</dd></div>
                      <div className="rounded-xl bg-surface-2 px-2 py-2"><dt className="text-[10px] tracking-wide text-muted uppercase">Rank score</dt><dd className="font-semibold tabular-nums">{r.rankScore}</dd></div>
                    </dl>
                    {r.unlocksOccasions.length > 0 && <p className="mt-2 text-xs text-good">Unlocks: {r.unlocksOccasions.map((o) => OCCASION_BY_ID[o]?.label).join(", ")}</p>}
                    {r.assumes.length > 0 && <p className="mt-2 text-xs text-warn">Estimate assumes you also add: {r.assumes.join(", ")} (you have none in that category).</p>}
                    {r.complements.length > 0 && (
                      <p className="mt-2 text-xs text-muted">
                        Works with: {r.complements.map((c, i) => <span key={c.id}>{i > 0 && ", "}<Link href={`/wardrobe/${c.id}`} className="underline decoration-line underline-offset-2 hover:text-ink">{c.name}</Link></span>)}
                      </p>
                    )}
                    {r.preview.length > 0 && (
                      <div className="mt-4">
                        <p className="mb-2 text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">Outfits you could wear</p>
                        <div className="grid grid-cols-3 gap-2">
                          {r.preview.map((p, i) => (
                            <div key={i} className="rounded-2xl bg-bg p-1.5">
                              <OutfitBoard components={resolveComponents(p.components, byId)} compact />
                              <div className="mt-1 flex justify-center"><ScoreRing score={p.score} size={30} /></div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </Section>

          <div className="grid gap-8 lg:grid-cols-2">
            <Section title="Occasion coverage">
              <div className="divide-y divide-line rounded-2xl bg-surface">
                {report.occasionCoverage.map((o) => (
                  <div key={o.occasion} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <span>{o.label}</span>
                    <span className="flex items-center gap-2 text-xs text-muted">
                      {o.viable > 0 ? <Badge tone="good">{o.viable}+ strong</Badge> : <Badge tone="danger">gap</Badge>}
                      <span className="w-14 text-right tabular-nums">best {o.bestScore ?? "—"}</span>
                    </span>
                  </div>
                ))}
              </div>
            </Section>
            <Section title="Seasonal coverage (items)">
              <div className="overflow-hidden rounded-2xl bg-surface">
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted"><tr className="border-b border-line">{["", "Tops", "Bottoms", "Shoes", "Outer"].map((h) => <th key={h} className="px-3 py-2.5 text-left font-medium">{h}</th>)}</tr></thead>
                  <tbody>
                    {report.seasonCoverage.map((s) => (
                      <tr key={s.season} className="border-b border-line last:border-0">
                        <td className="px-3 py-2.5">{SEASON_LABELS[s.season]}</td>
                        {[s.tops, s.bottoms, s.shoes, s.outerwear].map((n, i) => <td key={i} className={clsx("px-3 py-2.5 tabular-nums", n === 0 && "text-danger")}>{n}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>
          </div>
        </>
      )}

      <Section title={`Wishlist · ${wanted.length}`} className="mt-4">
        {!wishlist ? (
          <Skeleton className="h-24" />
        ) : wishlist.length === 0 ? (
          <Empty icon={<ShoppingBag className="size-8" />} title="Wishlist is empty" body="Save recommendations here, then mark them purchased when you buy them." />
        ) : (
          <div className="divide-y divide-line rounded-2xl bg-surface">
            {[...wanted, ...purchased].map((w) => (
              <div key={w.id} className={clsx("flex items-center gap-3 px-4 py-3", w.status === "purchased" && "opacity-60")}>
                <div className="size-9 shrink-0 rounded-xl ring-1 ring-black/10 dark:ring-white/25" style={{ background: COLOR_BY_ID[w.color]?.hex }} />
                <div className="min-w-0 flex-1">
                  <p className={clsx("truncate text-sm font-medium", w.status === "purchased" && "line-through")}>{w.title}</p>
                  <p className="truncate text-xs text-muted">
                    {SUBCATEGORY_BY_ID[w.subcategory]?.label} · est. {money(w.priceLow)}–{money(w.priceHigh)} · {w.priority}
                  </p>
                </div>
                {w.status === "wanted" ? (
                  <Button size="sm" variant="outline" onClick={() => run(async () => { await api.patch(`/api/wishlist/${w.id}`, { status: "purchased" }); await refreshAll(); setAdding(w); }, "Marked purchased")}>
                    <Check className="size-4" /> <span className="hidden sm:inline">Purchased</span>
                  </Button>
                ) : (
                  <>
                    <Button size="sm" variant="outline" onClick={() => setAdding(w)}><PackagePlus className="size-4" /> <span className="hidden sm:inline">Add to wardrobe</span></Button>
                    <IconButton label="Move back to wanted" onClick={() => run(async () => { await api.patch(`/api/wishlist/${w.id}`, { status: "wanted" }); await refreshAll(); })}><RotateCcw className="size-4" /></IconButton>
                  </>
                )}
                <IconButton label="Remove from wishlist" onClick={async () => { if (await confirm({ title: "Remove from wishlist?", confirm: "Remove", danger: true })) run(async () => { await api.del(`/api/wishlist/${w.id}`); await refreshAll(); }, "Removed"); }}>
                  <Trash2 className="size-4" />
                </IconButton>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Sheet open={!!adding} onClose={() => setAdding(null)} title="Add your new piece" size="xl">
        {adding && (
          <ItemForm
            initial={fromWishlist(adding)}
            submitLabel="Add to wardrobe"
            onCancel={() => setAdding(null)}
            onSubmit={async (v) => {
              await api.post("/api/items", v);
              await refreshAll();
              await mutate();
              toast("Added to wardrobe — gap analysis updated");
              setAdding(null);
            }}
          />
        )}
      </Sheet>
    </div>
  );
}

function fromWishlist(w: WishlistItem) {
  const c = CANDIDATES.find((x) => x.key === w.recommendationKey);
  return {
    ...EMPTY_ITEM,
    name: w.title,
    category: w.category,
    subcategory: w.subcategory,
    primaryColor: w.color,
    fit: w.fit,
    formality: c?.formality ?? SUBCATEGORY_BY_ID[w.subcategory]?.formality ?? 3,
    material: c?.material ?? "cotton",
    pattern: c?.pattern ?? "solid",
    seasons: c?.seasons ?? [],
    occasions: c?.occasions ?? [],
    purchaseDate: new Date().toISOString().slice(0, 10),
  };
}

function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-2xl bg-surface p-4">
      <p className="text-[11px] tracking-wide text-muted uppercase">{label}</p>
      <p className="mt-1 font-display text-3xl leading-none tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-[11px] text-muted">{hint}</p>}
    </div>
  );
}
