"use client";
import { use, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Trash2, Wand2 } from "lucide-react";
import type { ClothingItem } from "@/lib/domain/models";
import { api, useApi, prettyDate, refreshAll, todayLocal, useItems, useOutfits, useWear } from "@/lib/client/api";
import { ItemForm, toInput } from "@/components/wardrobe/ItemForm";
import { OutfitCard } from "@/components/outfits/OutfitCard";
import { Button, LinkButton } from "@/components/ui/Button";
import { Badge, Empty, Section, Skeleton } from "@/components/ui/misc";
import { useConfirm } from "@/components/ui/Confirm";
import { useAction } from "@/components/ui/Toast";

export default function ItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: item, error, mutate } = useApi<ClothingItem>(`/api/items/${id}`);
  const { data: outfits } = useOutfits();
  const { data: items } = useItems();
  const { data: wear } = useWear();
  const confirm = useConfirm();
  const run = useAction();

  const byId = useMemo(() => new Map((items ?? []).map((i) => [i.id, i])), [items]);
  const withItem = (outfits ?? []).filter((o) => o.components.some((c) => c.itemId === id));
  const history = (wear ?? []).filter((w) => w.itemIds.includes(id)).slice(0, 8);

  if (error) return <Empty title="Item not found" body="It may have been deleted." action={<LinkButton href="/wardrobe">Back to wardrobe</LinkButton>} />;
  if (!item) return <Skeleton className="h-[70vh]" />;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <Link href="/wardrobe" className="mr-auto inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft className="size-4" /> Wardrobe
        </Link>
        <Button variant="outline" size="sm" onClick={() => run(async () => { await api.post(`/api/items/${id}/wear`, { wornOn: todayLocal() }); await refreshAll(); await mutate(); }, "Logged as worn today")}>
          <Check className="size-4" /> Wore it today
        </Button>
        <LinkButton href={`/builder?lock=${id}`} variant="primary" size="sm">
          <Wand2 className="size-4" /> Build around this
        </LinkButton>
      </div>
      {item.source === "placeholder" && (
        <p className="mb-6 rounded-2xl bg-warn/10 px-4 py-3 text-sm text-warn">
          This is an illustrated placeholder, not a garment you own. Replace the photo with your own piece (it then counts as yours), or remove all placeholders in Settings.
        </p>
      )}
      <ItemForm
        key={item.updatedAt}
        initial={toInput(item)}
        submitLabel="Save changes"
        onSubmit={async (v) => {
          await api.patch(`/api/items/${id}`, v);
          await refreshAll();
          await mutate();
        }}
        extraActions={
          <Button
            type="button"
            variant="ghost"
            size="lg"
            className="text-danger"
            onClick={async () => {
              const n = withItem.length;
              if (await confirm({ title: "Delete item?", body: `${item.name} will be permanently removed${n ? ` and taken out of ${n} saved outfit${n > 1 ? "s" : ""}` : ""}. This can't be undone.`, confirm: "Delete", danger: true })) {
                const ok = await run(async () => { await api.del(`/api/items/${id}`); return true; }, "Item deleted");
                if (ok) { router.push("/wardrobe"); refreshAll(); }
              }
            }}
          >
            <Trash2 className="size-4" /> Delete
          </Button>
        }
      />

      <Section title={`In ${withItem.length} saved outfit${withItem.length === 1 ? "" : "s"}`} className="mt-14" action={withItem.length > 0 ? <Link href={`/outfits?item=${id}`} className="text-xs text-muted underline">View in library</Link> : undefined}>
        {withItem.length === 0 ? (
          <Empty title="Not in any outfit yet" action={<LinkButton href={`/builder?lock=${id}`} variant="primary">Build around this</LinkButton>} />
        ) : (
          <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
            {withItem.map((o) => <OutfitCard key={o.id} outfit={o} byId={byId} />)}
          </div>
        )}
      </Section>

      <Section title="Wear history">
        {history.length === 0 ? (
          <p className="text-sm text-muted">No wears logged yet. Counted wears: {item.wearCount}.</p>
        ) : (
          <ul className="divide-y divide-line rounded-2xl bg-surface">
            {history.map((w) => (
              <li key={w.id} className="flex items-center justify-between px-4 py-3 text-sm">
                <span>{prettyDate(w.wornOn)}</span>
                {w.outfitId ? <Badge>In an outfit</Badge> : <Badge>On its own</Badge>}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
