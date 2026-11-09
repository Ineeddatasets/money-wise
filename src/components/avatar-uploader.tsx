"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { Camera, Trash } from "lucide-react";
import { removeAvatar, uploadAvatar } from "@/app/actions/avatar";
import { FormMessage } from "./action-form";
import { Avatar } from "./avatar";
import { buttonClass } from "./ui";

const OUTPUT_SIZE = 384;
const ACCEPT = "image/jpeg,image/png,image/webp";

/** Center-crops the picture to a square and shrinks it, so uploads stay around 30-80 KB. */
async function squareAndShrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.min(OUTPUT_SIZE, side);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.86));
  if (blob && blob.type === "image/webp") return blob;
  // Older browsers can't encode WebP; JPEG works everywhere.
  const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
  if (!jpeg) throw new Error("encode failed");
  return jpeg;
}

export function AvatarUploader({ name, src }: { name: string; src: string | null }) {
  const [state, upload, pending] = useActionState(uploadAvatar, null);
  const [preview, setPreview] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  // Drop the local preview once the saved picture comes back from the server.
  useEffect(() => {
    if (state?.ok) setPreview(null);
  }, [state]);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setLocalError(null);
    if (!ACCEPT.split(",").includes(file.type)) return setLocalError("Use a JPG, PNG or WebP picture.");
    if (file.size > 15 * 1024 * 1024) return setLocalError("That picture is over 15 MB. Try a smaller one.");
    try {
      const blob = await squareAndShrink(file);
      setPreview(URL.createObjectURL(blob));
      const fd = new FormData();
      fd.append("avatar", new File([blob], blob.type === "image/webp" ? "avatar.webp" : "avatar.jpg", { type: blob.type }));
      startTransition(() => upload(fd));
    } catch {
      setLocalError("Couldn't read that picture. Try another one.");
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-5">
        <div className="relative">
          <Avatar name={name} src={preview ?? src} size={80} className={pending ? "opacity-60" : undefined} />
          {pending && <span className="absolute inset-0 animate-pulse rounded-full ring-4 ring-accent-soft" aria-hidden />}
        </div>
        <div className="flex flex-wrap gap-2">
          <input ref={input} type="file" accept={ACCEPT} className="sr-only" id="avatar-file" onChange={onPick} />
          <button type="button" className={buttonClass.secondary} disabled={pending} onClick={() => input.current?.click()}>
            <Camera className="size-4" aria-hidden /> {pending ? "Uploading" : src ? "Change picture" : "Upload picture"}
          </button>
          {src && !pending && (
            <form
              action={removeAvatar}
              onSubmit={(e) => {
                if (!window.confirm("Remove your profile picture?")) e.preventDefault();
              }}
            >
              <button type="submit" className={buttonClass.danger}>
                <Trash className="size-4" aria-hidden /> Remove
              </button>
            </form>
          )}
        </div>
      </div>
      <p className="mt-3 text-xs text-muted">JPG, PNG or WebP. It&apos;s cropped to a square and only you can see it.</p>
      {localError ? <FormMessage state={{ error: localError }} /> : <FormMessage state={state} />}
    </div>
  );
}
