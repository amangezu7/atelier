import clsx from "clsx";
import type { EngineWeights, ScoreBreakdown } from "@/lib/domain/models";

export function ScoreRing({ score, size = 52, label = true }: { score: number | null | undefined; size?: number; label?: boolean }) {
  const s = score ?? 0;
  const r = size / 2 - 4;
  const c = 2 * Math.PI * r;
  const tone = s >= 85 ? "var(--good)" : s >= 72 ? "var(--accent)" : s >= 60 ? "var(--warn)" : "var(--danger)";
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} title="Style compatibility estimate (rule-based)">
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={3.5} />
        {score != null && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={tone} strokeWidth={3.5} strokeDasharray={c} strokeDashoffset={c * (1 - s / 100)} strokeLinecap="round" className="transition-[stroke-dashoffset] duration-500" />}
      </svg>
      <span className="absolute text-sm font-semibold tabular-nums">{score ?? "—"}</span>
      {label && <span className="sr-only">Compatibility estimate {score ?? "unavailable"} out of 100</span>}
    </div>
  );
}

const DIMS: { key: keyof ScoreBreakdown; label: string }[] = [
  { key: "color", label: "Color" },
  { key: "fit", label: "Fit & proportion" },
  { key: "formality", label: "Formality" },
  { key: "material", label: "Material" },
  { key: "season", label: "Season" },
];

export function ScoreBreakdownBars({ breakdown, weights, className }: { breakdown: ScoreBreakdown; weights?: EngineWeights; className?: string }) {
  return (
    <div className={clsx("grid gap-2", className)}>
      {DIMS.map((d) => (
        <div key={d.key} className="grid grid-cols-[7.5rem_1fr_2rem] items-center gap-2 text-xs">
          <span className="text-muted">
            {d.label}
            {weights && <span className="opacity-60"> · {weights[d.key]}%</span>}
          </span>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-ink-2 transition-all duration-500" style={{ width: `${breakdown[d.key]}%` }} />
          </div>
          <span className="text-right tabular-nums">{breakdown[d.key]}</span>
        </div>
      ))}
    </div>
  );
}
