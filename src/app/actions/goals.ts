"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { isISODate, parseISODate, todayISO } from "@/lib/dates";
import { formatMoney, parseAmount } from "@/lib/money";
import { str, type ActionState } from "@/lib/forms";

function refresh() {
  for (const p of ["/goals", "/dashboard", "/insights"]) revalidatePath(p);
}

export async function createGoal(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const name = str(fd, "name", 60);
  const icon = str(fd, "icon", 8) || "🎯";
  const target = parseAmount(str(fd, "target", 30));
  const deadline = str(fd, "deadline", 10);
  const initialRaw = str(fd, "initial", 30);
  const initial = initialRaw ? parseAmount(initialRaw) : 0;

  if (!name) return { error: "Give your goal a name." };
  if (!target) return { error: "Enter a target amount." };
  if (deadline && !isISODate(deadline)) return { error: "Pick a valid deadline." };
  if (initialRaw && !initial) return { error: "Enter a valid starting amount." };

  const today = parseISODate(todayISO(user.timezone));
  const saved = initial ?? 0;
  await db.goal.create({
    data: {
      userId: user.id,
      name,
      icon,
      targetAmount: target,
      savedAmount: saved,
      deadline: deadline ? parseISODate(deadline) : null,
      // The starting amount counts toward progress but not toward your saving pace,
      // so it isn't recorded as a contribution.
      completedAt: saved >= target ? today : null,
    },
  });
  refresh();
  return { ok: true, message: `Goal “${name}” created.` };
}

export async function contribute(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const goalId = str(fd, "goalId", 40);
  const amount = parseAmount(str(fd, "amount", 30));
  const withdraw = str(fd, "kind", 10) === "withdraw";
  if (!amount) return { error: "Enter an amount." };

  const goal = await db.goal.findFirst({ where: { id: goalId, userId: user.id } });
  if (!goal) return { error: "Goal not found." };
  const delta = withdraw ? -Math.min(amount, goal.savedAmount) : amount;
  if (delta === 0) return { error: "Nothing saved in this goal yet." };

  const today = parseISODate(todayISO(user.timezone));
  const saved = goal.savedAmount + delta;
  await db.$transaction([
    db.goalContribution.create({ data: { goalId, amount: delta, date: today, note: withdraw ? "Withdrawal" : "" } }),
    db.goal.update({
      where: { id: goalId },
      data: { savedAmount: saved, completedAt: saved >= goal.targetAmount ? (goal.completedAt ?? today) : null },
    }),
  ]);
  refresh();
  if (!withdraw && saved >= goal.targetAmount && !goal.completedAt) {
    return { ok: true, message: `You reached “${goal.name}”!` };
  }
  return { ok: true, message: `${withdraw ? "Withdrew" : "Added"} ${formatMoney(Math.abs(delta), user.currency)}.` };
}

export async function deleteGoal(fd: FormData): Promise<void> {
  const user = await requireUser();
  await db.goal.deleteMany({ where: { id: str(fd, "id", 40), userId: user.id } });
  refresh();
}
