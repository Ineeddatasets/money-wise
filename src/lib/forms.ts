// Small helpers shared by the server actions.

export type ActionState = {
  ok?: boolean;
  error?: string;
  message?: string;
  /** Extra notice shown after a successful save, e.g. an unusual-expense warning. */
  notice?: string;
} | null;

export function str(fd: FormData, key: string, max = 200): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

/** A relative path we can safely redirect to after login. */
export function safeNext(value: string): string {
  return value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\") ? value : "/dashboard";
}
