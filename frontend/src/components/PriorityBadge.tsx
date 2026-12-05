import type { ReactNode } from "react"
import type { Case } from "@/lib/types"
import { PRIORITY } from "@/lib/labels"
import { cn } from "@/lib/utils"

/** Priority label: coloured dot + word, on a soft tint of the same colour. */
export function PriorityBadge({ priority, className }: { priority: Case["priority"]; className?: string }) {
  const p = PRIORITY[priority]
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-xs font-semibold", className)}
      style={{ backgroundColor: p.tint, color: p.text }}
    >
      <span className="size-1.5 rounded-full" style={{ backgroundColor: p.hex }} />
      {p.label}
    </span>
  )
}

/** Small tag. "reason" tags explain the priority; "flag" tags need a person's attention. */
export function Chip({ children, tone = "reason" }: { children: ReactNode; tone?: "reason" | "flag" | "info" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded px-1.5 py-0.5 text-xs",
        tone === "reason" && "bg-secondary text-foreground",
        tone === "flag" && "bg-[#fef3dc] text-[#7a4d00]",
        tone === "info" && "bg-accent text-primary",
      )}
    >
      {children}
    </span>
  )
}
