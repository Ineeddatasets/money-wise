import {
  Briefcase,
  Bus,
  Clapperboard,
  Coins,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Laptop,
  Scissors,
  ShoppingBag,
  ShoppingBasket,
  Tag,
  Tv,
  UtensilsCrossed,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { cn } from "./ui";

// Default categories get a consistent line icon; custom ones keep the emoji the user picked.
const ICONS: Record<string, LucideIcon> = {
  Food: UtensilsCrossed,
  Groceries: ShoppingBasket,
  Transport: Bus,
  Housing: House,
  "Bills & Utilities": Zap,
  Subscriptions: Tv,
  Shopping: ShoppingBag,
  Entertainment: Clapperboard,
  Health: HeartPulse,
  Education: GraduationCap,
  "Personal Care": Scissors,
  "Gifts & Donations": Gift,
  Other: Tag,
  Allowance: Wallet,
  Salary: Briefcase,
  Freelance: Laptop,
  "Gifts Received": Gift,
  "Other Income": Coins,
};

export function CategoryIcon({
  name,
  emoji,
  size = "md",
  className,
}: {
  name: string;
  emoji?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const Icon = ICONS[name] ?? (emoji ? null : Tag);
  const box = { sm: "size-7 rounded-lg", md: "size-9 rounded-xl", lg: "size-11 rounded-2xl" }[size];
  const glyph = { sm: "size-3.5", md: "size-4", lg: "size-5" }[size];
  return (
    <span className={cn("flex shrink-0 items-center justify-center bg-surface-2 text-ink-2", box, className)} aria-hidden>
      {Icon ? <Icon className={glyph} /> : <span className={size === "sm" ? "text-sm" : "text-base"}>{emoji}</span>}
    </span>
  );
}
