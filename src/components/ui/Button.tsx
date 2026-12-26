import clsx from "clsx";
import Link from "next/link";
import { Loader2 } from "lucide-react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "outline";
const base = "inline-flex items-center justify-center gap-2 rounded-full text-sm font-medium transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const variants: Record<Variant, string> = {
  primary: "bg-accent text-accent-ink hover:opacity-90",
  secondary: "bg-surface-2 text-ink hover:bg-line",
  outline: "border border-line text-ink hover:bg-surface-2",
  ghost: "text-ink-2 hover:bg-surface-2",
  danger: "bg-danger text-white hover:opacity-90",
};
const sizes = { sm: "h-8 px-3 text-xs", md: "h-10 px-4", lg: "h-12 px-6 text-[15px]" };

type Common = { variant?: Variant; size?: keyof typeof sizes; className?: string; loading?: boolean };

export function Button({ variant = "secondary", size = "md", className, loading, children, disabled, ...rest }: Common & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className={clsx(base, variants[variant], sizes[size], className)} disabled={disabled || loading} {...rest}>
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

export function LinkButton({ variant = "secondary", size = "md", className, href, children }: Common & { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={clsx(base, variants[variant], sizes[size], className)}>
      {children}
    </Link>
  );
}

export function IconButton({ label, className, active, ...rest }: { label: string; active?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      aria-label={label}
      title={label}
      className={clsx("grid size-9 shrink-0 place-items-center rounded-full transition hover:bg-surface-2 active:scale-95 disabled:opacity-40", active ? "text-ink" : "text-muted", className)}
      {...rest}
    />
  );
}
