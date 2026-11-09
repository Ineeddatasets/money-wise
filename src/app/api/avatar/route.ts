import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

/** The signed-in user's profile picture. Private: only served to its owner. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  const row = await db.user.findUnique({ where: { id: user.id }, select: { avatar: true, avatarType: true } });
  if (!row?.avatar || !row.avatarType) return new Response(null, { status: 404 });

  return new Response(Buffer.from(row.avatar), {
    headers: {
      "Content-Type": row.avatarType,
      // URLs carry a version, so the browser can keep each one for a long time.
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
