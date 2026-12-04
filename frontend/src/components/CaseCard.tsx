import type { Case } from "@/lib/types"
import { LANGUAGE, PRIORITY, timeAgo } from "@/lib/labels"
import { cn } from "@/lib/utils"
import { Chip, PriorityBadge } from "./PriorityBadge"

interface Props {
  c: Case
  selected: boolean
  onSelect: (id: string) => void
}

export function CaseCard({ c, selected, onSelect }: Props) {
  return (
    <button
      type="button"
      onClick={() => onSelect(c.id)}
      className={cn(
        "w-full rounded-lg border border-l-4 bg-card p-3 text-left transition-colors hover:bg-muted/60",
        selected && "ring-2 ring-foreground/70",
      )}
      style={{ borderLeftColor: PRIORITY[c.priority].hex }}
    >
      <div className="mb-1 flex items-center gap-2">
        <PriorityBadge priority={c.priority} />
        <span className="text-xs text-muted-foreground">{LANGUAGE[c.language]}</span>
        <span className="ml-auto text-xs text-muted-foreground">{timeAgo(c.created_at)}</span>
      </div>

      <p className="text-sm leading-snug">{c.summary_en || "(no summary)"}</p>

      <div className="mt-2 flex flex-wrap gap-1">
        {c.reasons.map((r) => (
          <Chip key={r}>{r}</Chip>
        ))}
        {c.merged_count > 1 && <Chip tone="info">{c.merged_count} reports merged</Chip>}
        {c.lat === null && <Chip tone="warn">No location</Chip>}
        {c.needs_review && <Chip tone="warn">Needs review</Chip>}
        {c.status !== "open" && <Chip>{c.status === "assigned" ? `Assigned: ${c.assigned_team ?? ""}` : "Resolved"}</Chip>}
      </div>
    </button>
  )
}
