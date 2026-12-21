import { Braces, Coffee, Gamepad2, Headphones, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

// Sticker-style decorations (purple family only). Hover to straighten and pop.
const items = [
  { Icon: Gamepad2, tone: "bg-violet-600 text-white", pos: "right-2 top-4", r: "-8deg", d: "0s" },
  { Icon: Headphones, tone: "bg-purple-300 text-purple-950", pos: "right-36 top-28", r: "9deg", d: "-1.5s" },
  { Icon: Braces, tone: "bg-indigo-500 text-white", pos: "right-6 top-60", r: "6deg", d: "-3s" },
  { Icon: Sparkles, tone: "bg-fuchsia-400 text-purple-950", pos: "right-40 top-[22rem]", r: "-10deg", d: "-4.5s" },
  { Icon: Coffee, tone: "bg-violet-200 text-violet-900", pos: "right-4 top-[26rem]", r: "5deg", d: "-2.2s" },
];

export function Stickers() {
  return (
    <div aria-hidden className="pointer-events-none absolute right-0 top-0 hidden h-full w-72 xl:block">
      {items.map(({ Icon, tone, pos, r, d }, i) => (
        <div key={i} className={cn("floaty absolute", pos)} style={{ animationDelay: d }}>
          <div className={cn("sticker pointer-events-auto", tone)} style={{ "--r": r } as React.CSSProperties}>
            <Icon className="h-7 w-7" strokeWidth={2.25} />
          </div>
        </div>
      ))}
    </div>
  );
}
