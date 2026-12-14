import {
  BookOpen,
  Brain,
  Check,
  Crown,
  Dumbbell,
  Feather,
  Flag,
  Flame,
  Gem,
  GraduationCap,
  Languages,
  Leaf,
  Lightbulb,
  List,
  Lock,
  PenLine,
  Rocket,
  Shield,
  Sparkles,
  Star,
  Target,
  Trophy,
  User,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

// The icons of the app, by name. The server names the icon of an emblem.
const ICONS: Record<string, LucideIcon> = {
  "book-open": BookOpen,
  brain: Brain,
  check: Check,
  crown: Crown,
  dumbbell: Dumbbell,
  feather: Feather,
  flag: Flag,
  flame: Flame,
  gem: Gem,
  "graduation-cap": GraduationCap,
  languages: Languages,
  leaf: Leaf,
  lightbulb: Lightbulb,
  list: List,
  lock: Lock,
  "pen-line": PenLine,
  rocket: Rocket,
  shield: Shield,
  sparkles: Sparkles,
  star: Star,
  target: Target,
  trophy: Trophy,
  user: User,
};

export const ICON_NAMES = Object.keys(ICONS);

type Props = {
  name: string;
  className?: string;
};

/** An icon for decoration. A name that is not known gives a star. */
export default function Icon({ name, className }: Props) {
  const known = name in ICONS;
  const Component = known ? ICONS[name] : Star;

  return (
    <Component
      aria-hidden="true"
      data-icon={known ? name : "star"}
      className={className}
    />
  );
}