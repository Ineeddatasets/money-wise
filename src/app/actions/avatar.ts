"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import type { ActionState } from "@/lib/forms";

const MAX_BYTES = 1024 * 1024; // the browser resizes to ~384px first, so real uploads are far smaller

/** Detects the image type from the file's first bytes rather than trusting the browser. */
function sniffImageType(bytes: Uint8Array): string | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

export async function uploadAvatar(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const file = fd.get("avatar");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a picture first." };
  if (file.size > MAX_BYTES) return { error: "That picture is too large. Try one under 1 MB." };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImageType(bytes);
  if (!type) return { error: "Use a JPG, PNG or WebP picture." };

  await db.user.update({
    where: { id: user.id },
    data: { avatar: bytes, avatarType: type, avatarUpdatedAt: new Date() },
  });
  revalidatePath("/", "layout");
  return { ok: true, message: "Profile picture updated." };
}

export async function removeAvatar(): Promise<void> {
  const user = await requireUser();
  await db.user.update({ where: { id: user.id }, data: { avatar: null, avatarType: null, avatarUpdatedAt: null } });
  revalidatePath("/", "layout");
}
