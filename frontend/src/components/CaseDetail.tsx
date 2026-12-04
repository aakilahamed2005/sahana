import { useState, type ReactNode } from "react"
import type { Case } from "@/lib/types"
import { HAZARD, LANGUAGE, NEED, VULNERABLE, scriptFont, timeAgo } from "@/lib/labels"
import { Button } from "@/components/ui/button"
import { Chip, PriorityBadge } from "./PriorityBadge"

const TEAMS = ["Boat team A", "Boat team B", "Medical van", "Food & water truck"]

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[120px_1fr] gap-2 py-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span>{children}</span>
    </div>
  )
}

function Confidence({ value }: { value: number }) {
  const pct = Math.round(value * 100)
  const color = value >= 0.7 ? "bg-green-500" : value >= 0.4 ? "bg-amber-400" : "bg-red-500"
  return (
    <span className="inline-flex items-center gap-2">
      <span className="h-1.5 w-16 overflow-hidden rounded bg-muted">
        <span className={`block h-full ${color}`} style={{ width: `${pct}%` }} />
      </span>
      <span className="text-xs text-muted-foreground">{pct}%</span>
    </span>
  )
}

function maskPhone(n: string): string {
  return n.length > 4 ? `${"•".repeat(n.length - 3)}${n.slice(-3)}` : "•••"
}

interface Props {
  c: Case | undefined
  onAssign: (id: string, team: string) => void
}

export function CaseDetail({ c, onAssign }: Props) {
  const [team, setTeam] = useState(TEAMS[0])

  if (!c) {
    return <div className="p-6 text-sm text-muted-foreground">Select a case from the queue or the map.</div>
  }

  const font = scriptFont(c.language)
  const audio = c.media_urls.find((u) => /\.(ogg|opus|mp3|wav|m4a|webm)(\?|$)/i.test(u))
  const photo = c.media_urls.find((u) => /\.(jpe?g|png|webp)(\?|$)/i.test(u))

  return (
    <div className="space-y-4 p-4">
      <div className="flex items-center gap-2">
        <PriorityBadge priority={c.priority} />
        <span className="text-xs text-muted-foreground">
          #{c.id} · {LANGUAGE[c.language]} · {c.source} · {timeAgo(c.created_at)}
        </span>
      </div>

      <section className="space-y-2">
        <p className="font-medium leading-snug">{c.summary_en}</p>
        {c.summary_local && c.summary_local !== c.summary_en && (
          <p className={`text-sm text-muted-foreground ${font}`}>{c.summary_local}</p>
        )}
        {c.reasons.length > 0 && (
          <div className="flex flex-wrap gap-1">
            <span className="text-xs text-muted-foreground">Why this priority:</span>
            {c.reasons.map((r) => (
              <Chip key={r}>{r}</Chip>
            ))}
          </div>
        )}
      </section>

      {audio && <audio controls src={audio} className="w-full" />}
      {photo && <img src={photo} alt="Photo sent with the request" className="max-h-56 w-full rounded-md object-cover" />}

      {c.transcript_original && (
        <section>
          <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Original message</h3>
          <blockquote className={`rounded-md border bg-muted/40 p-2 text-sm ${font}`}>{c.transcript_original}</blockquote>
        </section>
      )}

      <section>
        <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Extracted by AI</h3>
        <Row label="Location">
          <span className={font}>{c.location_text || "Not given"}</span>
          {c.lat !== null && (
            <span className="ml-2 text-xs text-muted-foreground">
              ({c.lat.toFixed(4)}, {c.lng?.toFixed(4)})
            </span>
          )}
        </Row>
        <Row label="People">{c.people_count ?? "Not stated"}</Row>
        <Row label="Vulnerable">{c.vulnerable.map((v) => VULNERABLE[v]).join(", ") || "None stated"}</Row>
        <Row label="Medical">{c.medical_needs.join(", ") || "None stated"}</Row>
        <Row label="Hazards">{c.hazards.map((h) => HAZARD[h]).join(", ") || "None stated"}</Row>
        <Row label="Needs">{c.needs.map((n) => NEED[n]).join(", ") || "None stated"}</Row>
        {c.water_depth && <Row label="Water depth">{c.water_depth}</Row>}
        <Row label="Callback">{c.callback_number ? maskPhone(c.callback_number) : "Not given"}</Row>
        {c.missing_fields.length > 0 && (
          <Row label="Missing">
            <span className="text-amber-700 dark:text-amber-300">{c.missing_fields.join(", ")}</span>
          </Row>
        )}
      </section>

      <section>
        <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">AI confidence</h3>
        <Row label="Location"><Confidence value={c.confidence.location} /></Row>
        <Row label="People count"><Confidence value={c.confidence.people_count} /></Row>
        <Row label="Medical"><Confidence value={c.confidence.medical_needs} /></Row>
        {c.image_flag && <Row label="Image">{c.image_flag} (advice only)</Row>}
      </section>

      <section className="rounded-md border p-3">
        <h3 className="mb-2 text-sm font-semibold">Dispatch (a person decides)</h3>
        {c.status === "assigned" ? (
          <p className="text-sm">Assigned to {c.assigned_team}.</p>
        ) : (
          <div className="flex gap-2">
            <select
              value={team}
              onChange={(e) => setTeam(e.target.value)}
              className="flex-1 rounded-md border bg-background px-2 py-1.5 text-sm"
            >
              {TEAMS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            <Button onClick={() => onAssign(c.id, team)}>Assign team</Button>
          </div>
        )}
      </section>
    </div>
  )
}
