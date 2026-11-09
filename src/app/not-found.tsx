import Link from "next/link";
import { Compass } from "lucide-react";
import { buttonClass } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-surface text-ink-2 shadow-card">
        <Compass className="size-6" aria-hidden />
      </span>
      <h1 className="t-display text-ink">Page not found</h1>
      <p className="text-ink-2">That page doesn&apos;t exist, or it isn&apos;t yours.</p>
      <Link href="/dashboard" className={buttonClass.primary}>
        Back to dashboard
      </Link>
    </div>
  );
}
