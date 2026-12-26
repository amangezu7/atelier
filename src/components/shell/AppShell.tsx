"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { LayoutGrid, Shirt, Layers, BookMarked, Sparkles, ShoppingBag, Settings } from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";

export const NAV = [
  { href: "/", label: "Dashboard", short: "Home", icon: LayoutGrid },
  { href: "/wardrobe", label: "My Wardrobe", short: "Wardrobe", icon: Shirt },
  { href: "/builder", label: "Outfit Builder", short: "Builder", icon: Layers },
  { href: "/outfits", label: "My Outfits", short: "Outfits", icon: BookMarked },
  { href: "/dress-me", label: "Dress Me", short: "Dress Me", icon: Sparkles },
  { href: "/shopping", label: "Shopping & Gaps", short: "Shop", icon: ShoppingBag },
];

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  if (path.startsWith("/login")) return <main className="px-4 py-10">{children}</main>;
  return (
    <div className="md:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line px-4 py-6 md:flex lg:w-64">
        <Link href="/" className="mb-10 px-3">
          <span className="font-display text-3xl tracking-tight">Atelier</span>
          <span className="block text-[11px] tracking-[0.2em] text-muted uppercase">Wardrobe</span>
        </Link>
        <nav className="flex flex-col gap-1">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={clsx(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition",
                isActive(path, href) ? "bg-surface-2 font-medium text-ink" : "text-muted hover:bg-surface-2/60 hover:text-ink",
              )}
            >
              <Icon className="size-[18px]" strokeWidth={1.75} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto flex items-center justify-between px-1">
          <Link href="/settings" className={clsx("flex items-center gap-2 rounded-xl px-2 py-2 text-sm", isActive(path, "/settings") ? "text-ink" : "text-muted hover:text-ink")}>
            <Settings className="size-[18px]" strokeWidth={1.75} /> Settings
          </Link>
          <ThemeToggle />
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-bg/85 px-4 pt-[env(safe-area-inset-top)] backdrop-blur md:hidden">
        <Link href="/" className="py-3 font-display text-2xl">Atelier</Link>
        <div className="flex items-center">
          <ThemeToggle />
          <Link href="/settings" aria-label="Settings" className="grid size-9 place-items-center rounded-full text-muted">
            <Settings className="size-5" strokeWidth={1.75} />
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl min-w-0 flex-1 px-4 pt-6 pb-28 md:px-8 md:pt-10 md:pb-12 lg:px-12">{children}</main>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/92 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden" aria-label="Primary">
        <div className="grid grid-cols-6">
          {NAV.map(({ href, short, icon: Icon }) => (
            <Link key={href} href={href} className={clsx("flex flex-col items-center gap-1 pt-2.5 pb-2 text-[10px] font-medium transition", isActive(path, href) ? "text-ink" : "text-muted")}>
              <Icon className="size-[21px]" strokeWidth={isActive(path, href) ? 2 : 1.6} />
              {short}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
