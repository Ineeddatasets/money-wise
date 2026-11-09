import "server-only";
import { requireUser } from "./auth";
import { processDueRecurring } from "./recurring";
import { isMonthKey, todayISO } from "./dates";

/** Signed-in user for an app page, with due recurring transactions logged first. */
export async function loadPageUser() {
  const user = await requireUser();
  await processDueRecurring(user);
  const today = todayISO(user.timezone);
  return { user, today, currentMonth: today.slice(0, 7) };
}

/** The ?month= query param if it's a valid month not in the future, else the current month. */
export function pickMonth(value: string | string[] | undefined, currentMonth: string): string {
  return typeof value === "string" && isMonthKey(value) && value <= currentMonth ? value : currentMonth;
}

export function greeting(timeZone: string): string {
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", hourCycle: "h23" }).format(new Date()));
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}
