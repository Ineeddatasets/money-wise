"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  MessageCircle,
  Repeat,
  Settings,
  Target,
  Wallet,
} from "lucide-react";
import { logout } from "@/app/actions/auth";
import { ThemeToggle } from "./theme-toggle";
import { Avatar } from "./avatar";
import { cn } from "./ui";

const GROUPS = [
  {
    label: "Money",
    links: [
      { href: "/dashboard", label: "Dashboard", Icon: LayoutDashboard },
      { href: "/transactions", label: "Transactions", Icon: ArrowLeftRight },
    ],
  },
  {
    label: "Plan",
    links: [
      { href: "/budgets", label: "Budgets", Icon: Wallet },
      { href: "/goals", label: "Goals", Icon: Target },
      { href: "/recurring", label: "Recurring", Icon: Repeat },
    ],
  },
  {
    label: "Coach",
    links: [
      { href: "/coach", label: "Ask the coach", Icon: MessageCircle },
      { href: "/insights", label: "Insights", Icon: Lightbulb },
    ],
  },
];
const ALL_LINKS = [...GROUPS.flatMap((g) => g.links), { href: "/settings", label: "Settings", Icon: Settings }];

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5 text-ink", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon.svg" alt="" className="size-8" />
      <span className="font-display text-[1.15rem] font-semibold tracking-[-0.02em]">Money Wise</span>
    </span>
  );
}

export function AppNav({ userName, email, avatarUrl }: { userName: string; email: string; avatarUrl: string | null }) {
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const item = (href: string, label: string, Icon: typeof Settings) => (
    <Link
      key={href}
      href={href}
      aria-current={isActive(href) ? "page" : undefined}
      className={cn(
        "group flex items-center gap-3 rounded-xl px-3 py-2 text-[14px] transition-colors",
        isActive(href) ? "bg-surface font-medium text-ink shadow-card" : "text-ink-2 hover:bg-surface/60 hover:text-ink",
      )}
    >
      <Icon className={cn("size-[18px]", isActive(href) ? "text-accent" : "text-muted group-hover:text-ink-2")} aria-hidden />
      {label}
    </Link>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col px-4 py-6 lg:flex">
        <Link href="/dashboard" className="px-2">
          <Logo />
        </Link>
        <nav className="mt-9 flex flex-1 flex-col gap-6" aria-label="Main">
          {GROUPS.map((g) => (
            <div key={g.label}>
              <p className="mb-1.5 px-3 text-xs font-medium text-muted">{g.label}</p>
              <div className="flex flex-col gap-0.5">{g.links.map((l) => item(l.href, l.label, l.Icon))}</div>
            </div>
          ))}
        </nav>
        <div className="space-y-3">
          {item("/settings", "Settings", Settings)}
          <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-card">
            <Link href="/settings" className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent-soft" title="Change profile picture">
              <Avatar name={userName} src={avatarUrl} size={36} />
            </Link>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-ink">{userName}</p>
              <p className="truncate text-xs text-muted">{email}</p>
            </div>
            <form action={logout}>
              <button type="submit" className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-ink" aria-label="Log out" title="Log out">
                <LogOut className="size-4" />
              </button>
            </form>
          </div>
          <div className="flex justify-center">
            <ThemeToggle />
          </div>
        </div>
      </aside>

      {/* Mobile header + scrollable tabs */}
      <header className="sticky top-0 z-20 border-b border-line bg-page/90 backdrop-blur-xl lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <Link href="/dashboard">
            <Logo />
          </Link>
          <div className="flex items-center gap-1.5">
            <ThemeToggle />
            <Link href="/settings" className="rounded-full" aria-label="Profile and settings">
              <Avatar name={userName} src={avatarUrl} size={32} />
            </Link>
            <form action={logout}>
              <button type="submit" className="rounded-lg p-2 text-ink-2 hover:bg-surface-2" aria-label="Log out">
                <LogOut className="size-4" />
              </button>
            </form>
          </div>
        </div>
        <nav className="flex gap-1.5 overflow-x-auto px-4 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Main">
          {ALL_LINKS.map(({ href, label, Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm transition-colors",
                isActive(href) ? "bg-button font-medium text-button-ink" : "bg-surface text-ink-2 shadow-card",
              )}
            >
              <Icon className="size-3.5" aria-hidden />
              {label}
            </Link>
          ))}
        </nav>
      </header>
    </>
  );
}
