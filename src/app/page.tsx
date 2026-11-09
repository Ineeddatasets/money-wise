import Link from "next/link";
import { ArrowRight, Bot, Calculator, MessageCircle, ShieldCheck, Sparkles, Tv } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import type { BudgetStatus, GoalProjection } from "@/lib/analytics";
import { parseISODate } from "@/lib/dates";
import { Logo } from "@/components/app-nav";
import { buttonClass, cn } from "@/components/ui";
import { ThemeToggle } from "@/components/theme-toggle";
import { BudgetMeter, GoalMeter } from "@/components/meters";
import { CategoryIcon } from "@/components/category-icon";

// Example data for the product previews below. These are the app's real components.
const exampleFood: BudgetStatus = {
  categoryId: "food",
  categoryName: "Food",
  icon: "",
  limit: 800_000,
  spent: 620_000,
  remaining: 180_000,
  pct: 78,
  projected: 890_000,
  state: "pace",
};
const exampleTransport: BudgetStatus = { ...exampleFood, categoryId: "transport", categoryName: "Transport", limit: 250_000, spent: 143_300, remaining: 106_700, pct: 57, projected: 185_000, state: "ok" };
const exampleGoal: GoalProjection = {
  id: "laptop",
  name: "New laptop",
  icon: "💻",
  targetAmount: 4_500_000,
  savedAmount: 2_700_000,
  deadline: parseISODate("2027-06-30"),
  createdAt: parseISODate("2026-07-01"),
  contributions: [],
  remaining: 1_800_000,
  pct: 60,
  monthlyRate: 300_000,
  projectedDate: parseISODate("2027-04-22"),
  monthsToGo: 6,
  requiredMonthly: 230_000,
  onTrack: true,
  completed: false,
};

const QUICK_EXAMPLES = [
  { typed: "Jollibee 189", amount: "₱189", category: "Food" },
  { typed: "grab to school 156", amount: "₱156", category: "Transport" },
  { typed: "allowance 5k", amount: "+₱5,000", category: "Allowance" },
];

export default async function HomePage() {
  const user = await getCurrentUser();
  const primary = user ? { href: "/dashboard", label: "Open dashboard" } : { href: "/signup", label: "Start free" };

  return (
    <div className="min-h-dvh overflow-x-clip">
      <header className="mx-auto flex h-[72px] max-w-[1240px] items-center justify-between px-4 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-2" aria-label="Main">
          <a href="#how" className={cn(buttonClass.ghost, "hidden sm:inline-flex")}>
            How it works
          </a>
          <ThemeToggle />
          {!user && (
            <Link href="/login" className={buttonClass.ghost}>
              Log in
            </Link>
          )}
          <Link href={primary.href} className={buttonClass.primary}>
            {primary.label}
          </Link>
        </nav>
      </header>

      <main>
        {/* Hero: message left, live product components right */}
        <section className="mx-auto grid max-w-[1240px] items-center gap-14 px-4 pb-20 pt-10 sm:px-6 lg:min-h-[calc(100dvh-72px)] lg:grid-cols-[1.05fr_1fr] lg:pb-24 lg:pt-6">
          <div>
            <p className="rise inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-sm text-ink-2 shadow-card">
              <Sparkles className="size-3.5 text-accent" aria-hidden /> For students and first-jobbers
            </p>
            <h1 className="t-hero rise mt-6 max-w-[14ch] text-ink" style={{ "--i": 1 } as React.CSSProperties}>
              Your money, finally <span className="text-accent">explained.</span>
            </h1>
            <p className="rise mt-6 max-w-[46ch] text-lg leading-relaxed text-ink-2" style={{ "--i": 2 } as React.CSSProperties}>
              Money Wise tracks what you spend and tells you, in plain words, what to change next.
            </p>
            <div className="rise mt-9 flex flex-wrap items-center gap-3" style={{ "--i": 3 } as React.CSSProperties}>
              <Link href={primary.href} className={cn(buttonClass.primary, "px-6 py-3 text-[15px]")}>
                {primary.label} <ArrowRight className="size-4" aria-hidden />
              </Link>
              <a href="#how" className={cn(buttonClass.secondary, "px-6 py-3 text-[15px]")}>
                How it works
              </a>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[520px] lg:max-w-none" aria-label="Example of Money Wise">
            <div aria-hidden className="absolute -inset-x-10 -inset-y-12 -z-10 rounded-[48px] bg-[radial-gradient(60%_55%_at_60%_40%,var(--accent-soft),transparent_70%)]" />
            <div className="rise relative rounded-[20px] border border-line bg-surface p-5 pb-12 shadow-pop sm:p-6 sm:pb-14" style={{ "--i": 2 } as React.CSSProperties}>
              <p className="t-label">Budgets this month</p>
              <div className="mt-5 space-y-5">
                <BudgetMeter budget={exampleFood} currency="PHP" />
                <BudgetMeter budget={exampleTransport} currency="PHP" />
              </div>
            </div>
            <div
              className="rise relative z-10 -mt-6 ml-6 rounded-[20px] bg-accent p-5 text-accent-ink shadow-pop sm:ml-16 sm:p-6"
              style={{ "--i": 4 } as React.CSSProperties}
            >
              <p className="flex items-center gap-2 text-sm font-medium opacity-90">
                <Bot className="size-4" aria-hidden /> Your coach
              </p>
              <p className="mt-3 text-[15px] leading-relaxed">
                Food delivery is up 32% this month, mostly on weekday nights. Cooking 2 of those dinners a week saves about ₱2,000 a month.
              </p>
            </div>
            <div
              className="rise relative -mt-4 mr-6 rounded-[20px] border border-line bg-surface p-5 pt-9 shadow-pop sm:mr-12 sm:p-6 sm:pt-10"
              style={{ "--i": 6 } as React.CSSProperties}
            >
              <GoalMeter goal={exampleGoal} currency="PHP" compact />
            </div>
            <p className="mt-4 text-center text-xs text-muted">Example account</p>
          </div>
        </section>

        {/* The hook: numbers versus advice */}
        <section className="mx-auto max-w-[1240px] px-4 py-20 sm:px-6 lg:py-28">
          <h2 className="t-display reveal max-w-[20ch] text-ink">A pie chart can&apos;t tell you what to do next.</h2>
          <div className="mt-12 grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
            <div className="reveal rounded-[20px] border border-line bg-surface-2/60 p-7">
              <p className="text-sm text-muted">What most budgeting apps show you</p>
              <div className="mt-8 flex items-center gap-3">
                <CategoryIcon name="Food" size="lg" />
                <div>
                  <p className="text-sm text-ink-2">Food</p>
                  <p className="font-display text-3xl font-semibold tracking-tight text-ink">₱8,400</p>
                </div>
              </div>
              <p className="mt-8 text-sm text-muted">Then you&apos;re on your own.</p>
            </div>
            <div className="reveal rounded-[20px] border border-accent/25 bg-surface p-7 shadow-card">
              <p className="flex items-center gap-2 text-sm font-medium text-accent-text">
                <Bot className="size-4" aria-hidden /> What Money Wise tells you
              </p>
              <p className="mt-6 font-display text-[1.6rem] font-medium leading-snug tracking-[-0.015em] text-ink sm:text-[1.9rem]">
                You spent 32% more on food delivery than last month, mostly on weekday nights. Cooking 2 of those dinners a week would
                save about ₱2,000 a month, enough to reach your laptop goal 3 weeks earlier.
              </p>
            </div>
          </div>
        </section>

        {/* Features: five cells, mixed sizes and backgrounds */}
        <section className="mx-auto max-w-[1240px] px-4 pb-20 sm:px-6 lg:pb-28">
          <h2 className="t-display reveal max-w-[22ch] text-ink">Everything a first budget needs, nothing it doesn&apos;t.</h2>
          <div className="mt-12 grid gap-5 lg:grid-cols-6">
            <article className="reveal rounded-[20px] border border-line bg-surface p-7 shadow-card lg:col-span-4">
              <h3 className="t-title text-ink">Log it in two words</h3>
              <p className="mt-2 max-w-[48ch] text-ink-2">Type what you bought and what it cost. Money Wise fills in the place and the category.</p>
              <ul className="mt-7 space-y-2.5">
                {QUICK_EXAMPLES.map((q) => (
                  <li key={q.typed} className="flex flex-wrap items-center gap-3 rounded-2xl bg-surface-2/70 px-4 py-3">
                    <span className="min-w-40 font-medium text-ink">&ldquo;{q.typed}&rdquo;</span>
                    <ArrowRight className="size-4 text-muted" aria-hidden />
                    <span className="flex items-center gap-2 text-sm text-ink-2">
                      <CategoryIcon name={q.category} size="sm" />
                      <span className="tabular font-medium text-ink">{q.amount}</span> in {q.category}
                    </span>
                  </li>
                ))}
              </ul>
            </article>

            <article className="reveal flex flex-col rounded-[20px] bg-accent p-7 text-accent-ink shadow-pop lg:col-span-2">
              <h3 className="t-title">Warnings before payday, not after</h3>
              <p className="mt-2 opacity-90">&ldquo;You&apos;ve used 85% of your Food budget, and it&apos;s only the 18th.&rdquo;</p>
              <div className="mt-auto pt-7">
                <div className="rounded-2xl bg-surface p-4 text-ink">
                  <BudgetMeter budget={exampleFood} currency="PHP" />
                </div>
              </div>
            </article>

            <article className="reveal rounded-[20px] border border-line bg-surface p-7 shadow-card lg:col-span-2">
              <h3 className="t-title text-ink">Goals with a finish date</h3>
              <p className="mt-2 text-ink-2">See when you&apos;ll get there at your real saving pace.</p>
              <div className="mt-7">
                <GoalMeter goal={exampleGoal} currency="PHP" compact />
              </div>
            </article>

            <article className="reveal rounded-[20px] bg-surface-3/70 p-7 lg:col-span-2">
              <h3 className="t-title text-ink">Ask, get a straight answer</h3>
              <div className="mt-6 space-y-3 text-sm">
                <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-button px-4 py-2.5 text-button-ink">Can I afford a ₱3,000 concert ticket?</p>
                <p className="max-w-[90%] rounded-2xl rounded-tl-md bg-surface px-4 py-2.5 text-ink shadow-card">
                  Yes. You&apos;d still have about ₱4,200 left this month after bills and your usual savings.
                </p>
              </div>
            </article>

            <article className="reveal rounded-[20px] border border-line bg-surface p-7 shadow-card lg:col-span-2">
              <span className="flex size-11 items-center justify-center rounded-2xl bg-warning-soft text-warning-text">
                <Tv className="size-5" aria-hidden />
              </span>
              <h3 className="t-title mt-5 text-ink">Finds forgotten subscriptions</h3>
              <p className="mt-2 text-ink-2">&ldquo;iCloud has charged ₱49 four months in a row. Still using it?&rdquo;</p>
            </article>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="scroll-mt-6 bg-surface-2/60 py-20 lg:py-28">
          <div className="mx-auto grid max-w-[1240px] gap-12 px-4 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
            <div className="reveal">
              <h2 className="t-display max-w-[16ch] text-ink">Every number comes from your own data.</h2>
              <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-ink-2">
                The math is done by Money Wise, not guessed by a chatbot. The coach only puts it into words.
              </p>
            </div>
            <ol className="space-y-4">
              {[
                { Icon: Calculator, title: "Money Wise does the math", body: "Totals, trends, budget pace and goal dates are calculated from what you log." },
                { Icon: MessageCircle, title: "The coach explains it", body: "Plain-language tips sized to your real spending, like “cook 2 dinners a week”." },
                { Icon: ShieldCheck, title: "Every figure is checked", body: "Reports are checked against your data before you see them. No made-up amounts." },
              ].map(({ Icon, title, body }) => (
                <li key={title} className="reveal flex gap-5 rounded-[20px] bg-surface p-6 shadow-card">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <div>
                    <h3 className="t-heading text-ink">{title}</h3>
                    <p className="mt-1 text-ink-2">{body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Closing call to action */}
        <section className="mx-auto max-w-[1240px] px-4 py-20 sm:px-6 lg:py-28">
          <div className="reveal relative overflow-hidden rounded-[28px] border border-line bg-surface p-8 shadow-pop sm:p-12 lg:p-16">
            <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-accent-soft blur-3xl" />
            <div className="relative flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h2 className="t-display max-w-[18ch] text-ink">Make this the month your money makes sense.</h2>
                <p className="mt-4 max-w-[44ch] text-lg text-ink-2">Free to use. No bank login, just what you type.</p>
              </div>
              <Link href={primary.href} className={cn(buttonClass.primary, "self-start px-7 py-3.5 text-base lg:self-auto")}>
                {primary.label} <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-[1240px] flex-col gap-4 border-t border-line px-4 py-10 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <Logo />
        <p>Budgeting guidance, not licensed financial advice.</p>
      </footer>
    </div>
  );
}
