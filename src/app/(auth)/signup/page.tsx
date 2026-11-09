import Link from "next/link";
import type { Metadata } from "next";
import { SignupForm } from "@/components/auth-forms";
import { linkClass } from "@/components/ui";

export const metadata: Metadata = { title: "Sign up" };

export default function SignupPage() {
  return (
    <>
      <h1 className="t-display text-ink">Create your account</h1>
      <p className="mb-8 mt-2 text-ink-2">Free to use. Track spending, set budgets, and get advice that fits your numbers.</p>
      <SignupForm />
      <p className="mt-8 text-sm text-ink-2">
        Already have an account?{" "}
        <Link href="/login" className={linkClass}>
          Log in
        </Link>
      </p>
    </>
  );
}
