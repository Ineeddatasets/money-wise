import { cn } from "./ui";

export function initialsOf(name: string): string {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?"
  );
}

/** Round profile picture, or the user's initials when there is none. */
export function Avatar({ name, src, size = 36, className }: { name: string; src: string | null; size?: number; className?: string }) {
  const style = { width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.36)) };
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={`${name}'s profile picture`} style={style} className={cn("shrink-0 rounded-full object-cover", className)} />;
  }
  return (
    <span
      style={style}
      aria-label={name}
      className={cn("flex shrink-0 items-center justify-center rounded-full bg-button font-semibold text-button-ink", className)}
    >
      {initialsOf(name)}
    </span>
  );
}
