"use client";
import clsx from "clsx";
import { Check } from "lucide-react";
import { COLORS } from "@/lib/domain/taxonomy";

export function ColorMulti({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {COLORS.map((c) => {
        const on = value.includes(c.id);
        return (
          <button key={c.id} type="button" title={c.label} aria-label={c.label} aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== c.id) : [...value, c.id])} className={clsx("grid size-8 place-items-center rounded-full ring-1 ring-black/10 dark:ring-white/25 transition active:scale-90", on && "ring-2 ring-ink ring-offset-2 ring-offset-surface")} style={{ background: c.hex }}>
            {on && <Check className={clsx("size-4", c.l > 60 ? "text-black" : "text-white")} />}
          </button>
        );
      })}
    </div>
  );
}
