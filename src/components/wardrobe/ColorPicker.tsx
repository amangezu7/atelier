"use client";
import clsx from "clsx";
import { Check } from "lucide-react";
import { COLORS } from "@/lib/domain/taxonomy";

export function ColorPicker({ value, onChange, allowNone }: { value: string | null; onChange: (v: string | null) => void; allowNone?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {allowNone && (
        <button type="button" onClick={() => onChange(null)} className={clsx("h-8 rounded-full border px-3 text-xs", value == null ? "border-ink text-ink" : "border-line text-muted")}>
          None
        </button>
      )}
      {COLORS.map((c) => (
        <button
          key={c.id}
          type="button"
          title={c.label}
          aria-label={c.label}
          aria-pressed={value === c.id}
          onClick={() => onChange(c.id)}
          className={clsx("relative grid size-8 place-items-center rounded-full ring-1 ring-black/10 dark:ring-white/25 transition active:scale-90", value === c.id && "ring-2 ring-ink ring-offset-2 ring-offset-surface")}
          style={{ background: c.hex }}
        >
          {value === c.id && <Check className={clsx("size-4", c.l > 60 ? "text-black" : "text-white")} />}
        </button>
      ))}
    </div>
  );
}
