import type { ReactNode } from "react"
import type { Case } from "@/lib/types"
import { PRIORITY } from "@/lib/labels"
import { cn } from "@/lib/utils"

export function PriorityBadge({ priority, className }: { priority: Case["priority"]; className?: string }) {
  const p = PRIORITY[priority]
  return (
    <span className={cn("inline-flex items-center rounded px-1.5 py-0.5 text-xs font-semibold", p.badge, className)}>
      {p.label.toUpperCase()}
    </span>
  )
}

export function Chip({ children, tone = "default" }: { children: ReactNode; tone?: "default" | "warn" | "info" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-xs",
        tone === "warn" && "border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300",
        tone === "info" && "border-sky-500/50 bg-sky-500/10 text-sky-700 dark:text-sky-300",
        tone === "default" && "bg-muted text-foreground",
      )}
    >
      {children}
    </span>
  )
}
