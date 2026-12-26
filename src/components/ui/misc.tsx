"use client";
import clsx from "clsx";
import { Star } from "lucide-react";

export function Stars({ value, onChange, size = "md" }: { value: number; onChange?: (v: number) => void; size?: "sm" | "md" }) {
  const s = size === "sm" ? "size-3.5" : "size-5";
  return (
    <div className="flex items-center gap-0.5" role={onChange ? "radiogroup" : undefined} aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => {
        const icon = <Star className={clsx(s, n <= value ? "fill-earth text-earth" : "text-line")} />;
        return onChange ? (
          <button key={n} type="button" onClick={() => onChange(n === value ? 0 : n)} aria-label={`${n} star${n > 1 ? "s" : ""}`} aria-checked={n === value} role="radio" className="p-0.5 transition active:scale-90">
            {icon}
          </button>
        ) : (
          <span key={n}>{icon}</span>
        );
      })}
    </div>
  );
}

export function Badge({ children, tone = "neutral", className }: { children: React.ReactNode; tone?: "neutral" | "good" | "warn" | "danger" | "accent"; className?: string }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
        {
          neutral: "bg-surface-2 text-ink-2",
          good: "bg-good/15 text-good",
          warn: "bg-warn/15 text-warn",
          danger: "bg-danger/15 text-danger",
          accent: "bg-accent text-accent-ink",
        }[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-4xl leading-none md:text-5xl">{title}</h1>
        {subtitle && <p className="mt-2 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Empty({ icon, title, body, action }: { icon?: React.ReactNode; title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-line px-6 py-14 text-center">
      {icon && <div className="mb-3 text-muted">{icon}</div>}
      <p className="font-display text-2xl">{title}</p>
      {body && <p className="mt-1 max-w-sm text-sm text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx("animate-pulse rounded-2xl bg-surface-2", className)} />;
}

export function Section({ title, children, action, className }: { title: string; children: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <section className={clsx("mb-10", className)}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Shown wherever results come from rules rather than AI. */
export function RuleBasedNote({ children }: { children?: React.ReactNode }) {
  return (
    <p className="text-xs text-muted">
      <span className="font-medium text-ink-2">Rule-based styling.</span> {children ?? "Scores are opinionated estimates from styling heuristics, not objective measurements. No AI is used."}
    </p>
  );
}
