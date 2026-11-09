import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, signSession, verifySession } from "./session";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  currency: string;
  timezone: string;
  /** URL of the profile picture, or null when the user hasn't uploaded one. */
  avatarUrl: string | null;
};

export async function startSession(userId: string): Promise<void> {
  const token = await signSession(userId);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

/** The signed-in user for this request, or null. Cached per request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const jar = await cookies();
  const userId = await verifySession(jar.get(SESSION_COOKIE)?.value);
  if (!userId) return null;
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, currency: true, timezone: true, avatarUpdatedAt: true },
  });
  if (!user) return null;
  const { avatarUpdatedAt, ...rest } = user;
  // The version query string busts the browser cache when the picture changes.
  return { ...rest, avatarUrl: avatarUpdatedAt ? `/api/avatar?v=${avatarUpdatedAt.getTime()}` : null };
});

/** The signed-in user, or a redirect to the login page. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    // A cookie for a user that no longer exists (e.g. after a database reset) must be
    // cleared, or the proxy would bounce between /login and /dashboard.
    const jar = await cookies();
    redirect(jar.has(SESSION_COOKIE) ? "/session-expired" : "/login");
  }
  return user;
}
