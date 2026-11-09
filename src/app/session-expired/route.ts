import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/session";

/** Clears a stale session cookie and sends the visitor to log in again. */
export async function GET(request: Request) {
  const response = NextResponse.redirect(new URL("/login", request.url));
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
