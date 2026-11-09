import Link from "next/link";
import type { Metadata } from "next";
import { LoginForm } from "@/components/auth-forms";
import { linkClass } from "@/components/ui";
import { safeNext } from "@/lib/forms";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <>
      <h1 className="t-display text-ink">Welcome back</h1>
      <p className="mb-8 mt-2 text-ink-2">Log in to see how your month is going.</p>
      <LoginForm next={safeNext(next ?? "")} />
      <p className="mt-8 text-sm text-ink-2">
        New here?{" "}
        <Link href="/signup" className={linkClass}>
          Create an account
        </Link>
      </p>
    </>
  );
}
