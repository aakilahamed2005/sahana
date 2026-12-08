import type { ReactNode } from "react"
import type { Case } from "@/lib/types"
import { PRIORITY } from "@/lib/labels"
import { cn } from "@/lib/utils"

/** Priority label: coloured dot + word, on a soft tint of the same colour. */
export function PriorityBadge({ priority, className }: { priority: Case["priority"]; className?: string }) {
  const p = PRIORITY[priority]
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold", className)}
      style={{ backgroundColor: p.tint, color: p.text }}
    >
      <span className="size-1.5 rounded-full" style={{ backgroundColor: p.hex, boxShadow: priority === 1 ? `0 0 8px ${p.hex}` : undefined }} />
      {p.label}
    </span>
  )
}

/** Small tag. "reason" tags explain the priority; "flag" tags need a person's attention. */
export function Chip({ children, tone = "reason" }: { children: ReactNode; tone?: "reason" | "flag" | "info" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-xs",
        tone === "reason" && "bg-secondary text-foreground/90",
        tone === "flag" && "bg-alert-tint text-alert-text",
        tone === "info" && "bg-accent text-accent-foreground",
      )}
    >
      {children}
    </span>
  )
}
