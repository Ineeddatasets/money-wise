import Link from "next/link";
import { Bot } from "lucide-react";
import { Logo } from "@/components/app-nav";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-4 py-6 sm:px-10">
        <Link href="/" className="self-start">
          <Logo />
        </Link>
        <div className="rise mx-auto flex w-full max-w-[380px] flex-1 flex-col justify-center py-12">{children}</div>
      </div>
      <aside className="relative m-3 hidden overflow-hidden rounded-[28px] bg-accent p-12 text-accent-ink lg:flex lg:flex-col lg:justify-end">
        <div aria-hidden className="pointer-events-none absolute -left-24 -top-24 size-[28rem] rounded-full bg-white/10 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 right-0 size-96 rounded-full bg-black/10 blur-3xl" />
        <div className="relative max-w-[30rem]">
          <p className="flex items-center gap-2 text-sm font-medium opacity-90">
            <Bot className="size-4" aria-hidden /> What your coach might say
          </p>
          <p className="t-title mt-5 text-[1.9rem] leading-[1.25]">
            &ldquo;Cooking 2 of your delivery dinners a week would save about ₱2,000 a month, enough to reach your laptop goal 3 weeks
            sooner.&rdquo;
          </p>
          <p className="mt-6 text-sm opacity-80">Money Wise turns what you spend into advice you can act on.</p>
        </div>
      </aside>
    </div>
  );
}
