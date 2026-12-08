import type { Case } from "@/lib/types"
import { PRIORITY, READING_HEX, isReading, languageName, timeAgo } from "@/lib/labels"
import { cn } from "@/lib/utils"
import { Chip, PriorityBadge } from "./PriorityBadge"

interface Props {
  c: Case
  selected: boolean
  onSelect: (id: string) => void
}

/** One row of the queue: a coloured priority edge, the summary, and why it ranks where it does. */
export function CaseCard({ c, selected, onSelect }: Props) {
  const reading = isReading(c)
  const failed = c.ai_status === "failed"
  // Until the AI has read it, show what the sender actually wrote.
  const headline = c.summary_en || c.raw_text || (c.media_urls.length ? "Voice note or photo, not read yet" : "No text")
  return (
    <button
      type="button"
      onClick={() => onSelect(c.id)}
      aria-current={selected ? "true" : undefined}
      className={cn(
        "animate-card-in relative block w-full border-b px-4 py-3.5 text-left transition-colors",
        selected ? "bg-accent" : "hover:bg-secondary/70",
      )}
    >
      <span
        aria-hidden
        className="absolute inset-y-2 left-0 w-1 rounded-r-full"
        style={{ backgroundColor: reading ? READING_HEX : PRIORITY[c.priority].hex }}
      />
      <div className="mb-1.5 flex items-center gap-2">
        {reading ? (
          <span className="inline-flex items-center gap-1.5 rounded bg-secondary px-1.5 py-0.5 text-xs font-semibold text-muted-foreground">
            <span className="reading-dot size-1.5 rounded-full bg-primary" />
            {c.ai_status === "processing" ? "AI is reading" : "Waiting for AI"}
          </span>
        ) : (
          <PriorityBadge priority={c.priority} />
        )}
        {c.district && <span className="text-xs text-muted-foreground">{c.district}</span>}
        {!reading && <span className="text-xs text-muted-foreground">{languageName(c.language)}</span>}
        <span className="ml-auto text-xs tabular-nums text-muted-foreground">{timeAgo(c.created_at)}</span>
      </div>

      <p className={cn("line-clamp-3 text-sm leading-snug", reading ? "text-muted-foreground" : "text-foreground")}>
        {headline}
      </p>

      {!reading && (c.reasons.length > 0 || c.merged_count > 1 || c.lat === null || c.needs_review || c.status !== "open") && (
        <div className="mt-2 flex flex-wrap gap-1">
          {!failed &&
            c.reasons.map((r) => (
              <Chip key={r}>{r}</Chip>
            ))}
          {failed && <Chip tone="flag">AI couldn't read it</Chip>}
          {c.merged_count > 1 && <Chip tone="info">{c.merged_count} reports merged</Chip>}
          {c.lat === null && <Chip tone="flag">No location</Chip>}
          {c.location_check === "differs" && <Chip tone="flag">Location differs</Chip>}
          {c.location_check === "abroad" && <Chip tone="flag">Sent from abroad</Chip>}
          {c.needs_review && !failed && <Chip tone="flag">Needs review</Chip>}
          {c.status === "assigned" && <Chip tone="info">{c.assigned_team}</Chip>}
          {c.status === "resolved" && <Chip>Resolved</Chip>}
        </div>
      )}
    </button>
  )
}
