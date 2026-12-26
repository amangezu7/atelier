"use client";
import Link from "next/link";
import { ArrowRight, Sparkles, Undo2 } from "lucide-react";
import type { Analytics } from "@/lib/engine/analytics";
import { CATEGORY_LABELS, COLOR_BY_ID, SEASON_LABELS } from "@/lib/domain/taxonomy";
import { api, useApi, money, prettyDate, refreshAll, useItems, useOutfits } from "@/lib/client/api";
import { LinkButton, IconButton } from "@/components/ui/Button";
import { Empty, Section, Skeleton } from "@/components/ui/misc";
import { ItemImage } from "@/components/wardrobe/ItemImage";
import { useAction } from "@/components/ui/Toast";

export default function Dashboard() {
  const { data: a, error } = useApi<Analytics>("/api/analytics");
  const { data: items } = useItems();
  const { data: outfits } = useOutfits();
  const run = useAction();
  const byId = new Map((items ?? []).map((i) => [i.id, i]));
  const outfitName = new Map((outfits ?? []).map((o) => [o.id, o.name]));

  if (error) return <Empty title="Couldn't load dashboard" body={error.message} />;

  return (
    <div>
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.2em] text-muted uppercase">{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</p>
          <h1 className="mt-2 font-display text-5xl leading-[0.95] md:text-6xl">Your wardrobe,<br />considered.</h1>
        </div>
        <LinkButton href="/dress-me" variant="primary" size="lg"><Sparkles className="size-4" /> Dress me today</LinkButton>
      </div>

      {!a ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-28" />)}</div>
      ) : (
        <>
          <div className="mb-10 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Clothing items" value={a.totals.items} hint={a.totals.placeholders ? `incl. ${a.totals.placeholders} placeholders` : undefined} href="/wardrobe" />
            <Stat label="Saved outfits" value={a.totals.outfits} href="/outfits" />
            <Stat label="Recorded spend" value={money(a.spending.total)} hint={a.spending.unpricedItems ? `${a.spending.unpricedItems} items without a price` : "all items priced"} />
            <Stat label="Wears logged" value={a.totals.wearEvents} hint={a.totals.unavailable ? `${a.totals.unavailable} item(s) unavailable` : undefined} />
          </div>

          <div className="grid gap-x-10 lg:grid-cols-2">
            <Section title="By category">
              <Bars rows={a.byCategory.map((c) => ({ label: CATEGORY_LABELS[c.category], value: c.count }))} />
            </Section>
            <Section title="By color">
              <Bars rows={a.byColor.slice(0, 8).map((c) => ({ label: COLOR_BY_ID[c.color]?.label ?? c.color, value: c.count, swatch: COLOR_BY_ID[c.color]?.hex }))} />
            </Section>

            <Section title="Most versatile" action={<span className="text-[11px] text-muted">viable outfits each piece appears in</span>}>
              <ItemList rows={a.mostVersatile.map((r) => ({ id: r.id, value: `${r.outfits}` }))} byId={byId} />
            </Section>
            <Section title="Most worn">
              {a.mostWorn.length ? <ItemList rows={a.mostWorn.map((r) => ({ id: r.id, value: `${r.wearCount}×` }))} byId={byId} /> : <p className="text-sm text-muted">Log what you wear (Dress Me, outfits, or an item page) to see this.</p>}
            </Section>
            <Section title="Least worn">
              <ItemList rows={a.leastWorn.map((r) => ({ id: r.id, value: `${r.wearCount}×` }))} byId={byId} />
            </Section>
            <Section title="Cost per wear">
              {a.costPerWear.length ? (
                <ItemList rows={a.costPerWear.slice(0, 5).map((r) => ({ id: r.id, value: `${money(r.cpw)}`, sub: `${money(r.price)} / ${r.wearCount} wear${r.wearCount === 1 ? "" : "s"}` }))} byId={byId} />
              ) : (
                <p className="text-sm text-muted">Add purchase prices to your items to track cost per wear.</p>
              )}
            </Section>

            <Section title="Occasion coverage" action={<Link href="/shopping" className="text-[11px] text-muted underline">gap analysis</Link>}>
              <div className="grid gap-1.5">
                {a.occasionCoverage.map((o) => (
                  <div key={o.occasion} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 text-sm">
                    <span className="truncate">{o.label}</span>
                    <span className="text-xs text-muted tabular-nums">{o.items} items</span>
                    <span className={`w-20 text-right text-xs tabular-nums ${o.savedOutfits ? "" : "text-muted"}`}>{o.savedOutfits} outfit{o.savedOutfits === 1 ? "" : "s"}</span>
                  </div>
                ))}
              </div>
            </Section>
            <Section title="Seasonal coverage">
              <Bars rows={a.seasonCoverage.map((s) => ({ label: SEASON_LABELS[s.season], value: s.items, sub: `${s.savedOutfits} outfits` }))} />
            </Section>
          </div>

          <Section title="Recently worn">
            {a.recentWear.length === 0 ? (
              <Empty title="Nothing logged yet" body="Use “Wear today” in Dress Me or on any outfit." action={<LinkButton href="/dress-me" variant="primary">Dress me <ArrowRight className="size-4" /></LinkButton>} />
            ) : (
              <ul className="divide-y divide-line rounded-2xl bg-surface">
                {a.recentWear.map((w) => (
                  <li key={w.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="flex -space-x-3">
                      {w.itemIds.slice(0, 4).map((id) => byId.get(id) && <ItemImage key={id} item={byId.get(id)!} className="size-10 rounded-full ring-2 ring-surface" />)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{w.outfitId ? outfitName.get(w.outfitId) ?? "Outfit" : w.itemIds.length === 1 ? byId.get(w.itemIds[0])?.name : `${w.itemIds.length} pieces`}</p>
                      <p className="text-xs text-muted">{prettyDate(w.wornOn)}</p>
                    </div>
                    <IconButton label="Undo this wear entry" onClick={() => run(async () => { await api.del(`/api/wear/${w.id}`); await refreshAll(); }, "Wear entry removed")}>
                      <Undo2 className="size-4" />
                    </IconButton>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, hint, href }: { label: string; value: React.ReactNode; hint?: string; href?: string }) {
  const body = (
    <>
      <p className="text-[11px] tracking-wide text-muted uppercase">{label}</p>
      <p className="mt-2 font-display text-4xl leading-none tabular-nums">{value}</p>
      {hint && <p className="mt-1.5 text-[11px] text-muted">{hint}</p>}
    </>
  );
  return href ? <Link href={href} className="animate-fade-up rounded-2xl bg-surface p-4 transition hover:shadow-md">{body}</Link> : <div className="animate-fade-up rounded-2xl bg-surface p-4">{body}</div>;
}

function Bars({ rows }: { rows: { label: string; value: number; swatch?: string; sub?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="grid gap-2.5">
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[8.5rem_1fr_auto] items-center gap-3 text-sm">
          <span className="flex items-center gap-2 truncate">
            {r.swatch && <span className="size-3 shrink-0 rounded-full ring-1 ring-black/10 dark:ring-white/25" style={{ background: r.swatch }} />}
            {r.label}
          </span>
          <div className="h-2 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-ink-2 transition-all duration-700" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
          <span className="min-w-6 text-right text-xs tabular-nums text-muted">{r.value}{r.sub && <span className="ml-2 hidden sm:inline">{r.sub}</span>}</span>
        </div>
      ))}
    </div>
  );
}

function ItemList({ rows, byId }: { rows: { id: string; value: string; sub?: string }[]; byId: Map<string, import("@/lib/domain/models").ClothingItem> }) {
  if (!rows.length) return <p className="text-sm text-muted">No data yet.</p>;
  return (
    <ul className="grid gap-2">
      {rows.map((r) => {
        const it = byId.get(r.id);
        if (!it) return null;
        return (
          <li key={r.id}>
            <Link href={`/wardrobe/${r.id}`} className="flex items-center gap-3 rounded-xl p-1 transition hover:bg-surface">
              <ItemImage item={it} className="size-11 shrink-0 rounded-lg" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{it.name}</span>
                {r.sub && <span className="block text-xs text-muted">{r.sub}</span>}
              </span>
              <span className="text-sm font-medium tabular-nums">{r.value}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
