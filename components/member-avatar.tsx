import { SOFT, type Tone } from "@/components/gdg";
import { cn } from "@/lib/utils";

function initials(name: string) {
  // "ال" starts almost every Arabic family name, so it says nothing: السكيتي is س.
  // A zero-width break keeps two Arabic letters from joining into a word.
  return name
    .trim()
    .split(/\s+/)
    .map((part) => Array.from(part.replace(/^ال(?=..)/, ""))[0])
    .slice(0, 2)
    .join("\u200c")
    .toUpperCase();
}

const SIZE = {
  sm: "size-6 text-[10px]",
  md: "size-10 text-[13px]",
  lg: "size-14 text-[17px]",
} as const;

/** A person: their initials in a circle. `tone` only where the list says something about them (came, accepted). */
export function MemberAvatar({ name, tone = "blue", size = "md", className }: { name: string; tone?: Tone; size?: keyof typeof SIZE; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("grid shrink-0 place-items-center rounded-full font-bold", SOFT[tone], SIZE[size], className)}>
      {initials(name)}
    </span>
  );
}
