"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { isTxType } from "@/lib/categories";
import { isCurrency } from "@/lib/money";
import { str, type ActionState } from "@/lib/forms";

function isTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export async function updateProfile(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const name = str(fd, "name", 60);
  const currency = str(fd, "currency", 3);
  const timezone = str(fd, "timezone", 60);
  if (!name) return { error: "Enter your name." };
  if (!isCurrency(currency)) return { error: "Pick a currency." };
  if (!isTimeZone(timezone)) return { error: "Unknown timezone." };
  await db.user.update({ where: { id: user.id }, data: { name, currency, timezone } });
  revalidatePath("/", "layout");
  return { ok: true, message: "Profile saved." };
}

export async function addCategory(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const name = str(fd, "name", 40);
  const icon = str(fd, "icon", 8) || "🏷️";
  const type = str(fd, "type", 10);
  if (!name) return { error: "Name the category." };
  if (!isTxType(type)) return { error: "Choose income or expense." };
  const existing = await db.category.findFirst({ where: { userId: user.id, name, type } });
  if (existing && !existing.archived) return { error: "You already have that category." };
  if (existing) await db.category.update({ where: { id: existing.id }, data: { archived: false, icon } });
  else await db.category.create({ data: { userId: user.id, name, icon, type } });
  revalidatePath("/", "layout");
  return { ok: true, message: `Added “${name}”.` };
}

/** Deletes a category that was never used; archives one that has history. */
export async function removeCategory(fd: FormData): Promise<void> {
  const user = await requireUser();
  const category = await db.category.findFirst({
    where: { id: str(fd, "id", 40), userId: user.id },
    include: { _count: { select: { transactions: true } } },
  });
  if (!category) return;
  if (category._count.transactions === 0) {
    await db.category.delete({ where: { id: category.id } });
  } else {
    await db.category.update({ where: { id: category.id }, data: { archived: true } });
  }
  revalidatePath("/", "layout");
}

export async function restoreCategory(fd: FormData): Promise<void> {
  const user = await requireUser();
  await db.category.updateMany({ where: { id: str(fd, "id", 40), userId: user.id }, data: { archived: false } });
  revalidatePath("/", "layout");
}
