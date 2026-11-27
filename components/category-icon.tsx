import {
  Baby, Banknote, Bike, Book, Briefcase, Bus, Car, Clapperboard, Coffee, CreditCard, Dog, Dumbbell,
  Fuel, Gamepad2, Gift, GraduationCap, HandCoins, HeartPulse, House, Landmark, Laptop, Pill,
  PiggyBank, Plane, Popcorn, Receipt, Repeat, Shirt, ShoppingBag, ShoppingCart, Smartphone,
  Sparkles, Store, Tag, TrainFront, Undo2, Users, Utensils, Wallet, Wifi, Wrench, Zap,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  utensils: Utensils, coffee: Coffee, "shopping-cart": ShoppingCart, bus: Bus, car: Car, fuel: Fuel,
  "train-front": TrainFront, bike: Bike, plane: Plane, house: House, zap: Zap, wifi: Wifi,
  smartphone: Smartphone, "heart-pulse": HeartPulse, pill: Pill, dumbbell: Dumbbell,
  "graduation-cap": GraduationCap, book: Book, users: Users, baby: Baby, dog: Dog,
  popcorn: Popcorn, clapperboard: Clapperboard, "gamepad-2": Gamepad2, "shopping-bag": ShoppingBag,
  shirt: Shirt, sparkles: Sparkles, repeat: Repeat, "credit-card": CreditCard, receipt: Receipt,
  landmark: Landmark, wrench: Wrench, tag: Tag, briefcase: Briefcase, gift: Gift, laptop: Laptop,
  store: Store, "undo-2": Undo2, "piggy-bank": PiggyBank, wallet: Wallet, banknote: Banknote,
  "hand-coins": HandCoins,
};

export function CategoryIcon({
  icon,
  color,
  className,
  size = "md",
}: {
  icon: string;
  color: string;
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  const Icon = CATEGORY_ICONS[icon] ?? Tag;
  const box = { sm: "size-6", md: "size-8", lg: "size-10" }[size];
  const glyph = { sm: "size-3.5", md: "size-4", lg: "size-5" }[size];
  return (
    <span
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full", box, className)}
      style={{ backgroundColor: `${color}22`, color }}
      aria-hidden
    >
      <Icon className={glyph} />
    </span>
  );
}
