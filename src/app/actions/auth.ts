"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { endSession, startSession } from "@/lib/auth";
import { DEFAULT_CATEGORIES } from "@/lib/categories";
import { isCurrency } from "@/lib/money";
import { rateLimit } from "@/lib/rate-limit";
import { safeNext, str, type ActionState } from "@/lib/forms";

const SignupSchema = z.object({
  name: z.string().min(1, "Enter your name.").max(60),
  email: z.email("Enter a valid email address.").max(120),
  password: z
    .string()
    .min(8, "Use at least 8 characters for your password.")
    .refine((p) => new TextEncoder().encode(p).length <= 72, "Password is too long."),
  currency: z.string().refine(isCurrency, "Pick a currency."),
});

let dummyHash: Promise<string> | null = null;

async function clientKey(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

export async function signup(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = SignupSchema.safeParse({
    name: str(fd, "name", 60),
    email: str(fd, "email", 120).toLowerCase(),
    password: typeof fd.get("password") === "string" ? (fd.get("password") as string) : "",
    currency: str(fd, "currency", 3) || "PHP",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form and try again." };

  if (!rateLimit(`signup:${await clientKey()}`, 10, 60 * 60 * 1000).ok) {
    return { error: "Too many sign-ups from this network. Try again later." };
  }

  const { name, email, password, currency } = parsed.data;
  if (await db.user.findUnique({ where: { email }, select: { id: true } })) {
    return { error: "An account with this email already exists. Try logging in." };
  }

  const user = await db.user.create({
    data: {
      name,
      email,
      currency,
      passwordHash: await bcrypt.hash(password, 12),
      categories: { create: DEFAULT_CATEGORIES },
    },
  });
  await startSession(user.id);
  redirect("/dashboard?welcome=1");
}

export async function login(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const email = str(fd, "email", 120).toLowerCase();
  const password = typeof fd.get("password") === "string" ? (fd.get("password") as string) : "";
  if (!email || !password) return { error: "Enter your email and password." };

  if (!rateLimit(`login:${email}`, 8, 15 * 60 * 1000).ok || !rateLimit(`login-ip:${await clientKey()}`, 30, 15 * 60 * 1000).ok) {
    return { error: "Too many attempts. Wait a few minutes and try again." };
  }

  const user = await db.user.findUnique({ where: { email }, select: { id: true, passwordHash: true } });
  // Compare against a dummy hash when the user doesn't exist, so timing doesn't reveal which emails are registered.
  dummyHash ??= bcrypt.hash("money-wise-dummy-password", 12);
  const valid = await bcrypt.compare(password, user?.passwordHash ?? (await dummyHash));
  if (!user || !valid) return { error: "Incorrect email or password." };

  await startSession(user.id);
  redirect(safeNext(str(fd, "next", 200)));
}

export async function logout(): Promise<void> {
  await endSession();
  redirect("/login");
}
