import { useCallback, useEffect, useMemo, useState } from "react"
import type { Case } from "@/lib/types"
import { fetchCases } from "@/lib/api"
import { byUrgency } from "@/lib/labels"
import { SAMPLE_CASES } from "@/lib/sampleCases"
import { CaseCard } from "@/components/CaseCard"
import { CaseDetail } from "@/components/CaseDetail"
import { CaseMap } from "@/components/CaseMap"
import { cn } from "@/lib/utils"

const REFRESH_MS = 5000
type Lane = "queue" | "review" | "assigned"

export default function CommandPage() {
  const [cases, setCases] = useState<Case[]>([])
  const [offline, setOffline] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [lane, setLane] = useState<Lane>("queue")
  // Assignments made here before a backend "assign" endpoint exists (part 4).
  const [localAssign, setLocalAssign] = useState<Record<string, string>>({})

  const load = useCallback(async () => {
    try {
      const data = await fetchCases()
      setCases(data)
      setOffline(false)
    } catch {
      setCases(SAMPLE_CASES)
      setOffline(true)
    }
  }, [])

  // Poll the API every few seconds. Firestore live updates can replace this later.
  useEffect(() => {
    void load()
    const t = setInterval(() => void load(), REFRESH_MS)
    return () => clearInterval(t)
  }, [load])

  const all = useMemo(
    () =>
      cases.map((c) =>
        localAssign[c.id] ? { ...c, status: "assigned" as const, assigned_team: localAssign[c.id] } : c,
      ),
    [cases, localAssign],
  )

  const lanes = useMemo(() => {
    const open = all.filter((c) => c.status === "open")
    return {
      queue: open.filter((c) => !c.needs_review).sort(byUrgency),
      review: open.filter((c) => c.needs_review).sort(byUrgency),
      assigned: all.filter((c) => c.status !== "open").sort(byUrgency),
    }
  }, [all])

  const stats = {
    open: all.filter((c) => c.status === "open").length,
    critical: all.filter((c) => c.status === "open" && c.priority === 1).length,
    merged: all.reduce((n, c) => n + Math.max(0, c.merged_count - 1), 0),
    review: lanes.review.length,
  }

  const selected = all.find((c) => c.id === selectedId)
  const shown = lanes[lane]

  return (
    <div className="flex h-full flex-col">
      {/* Top bar: live counts */}
      <div className="flex flex-wrap items-center gap-6 border-b px-4 py-2 text-sm">
        <Stat label="Open" value={stats.open} />
        <Stat label="Critical" value={stats.critical} className="text-red-600" />
        <Stat label="Duplicates merged" value={stats.merged} />
        <Stat label="Needs review" value={stats.review} className="text-amber-600" />
        {offline && (
          <span className="ml-auto rounded bg-amber-100 px-2 py-1 text-xs text-amber-900">
            Backend offline: showing sample cases
          </span>
        )}
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[340px_1fr_380px]">
        {/* Left: queue */}
        <aside className="flex min-h-0 flex-col border-r">
          <div className="flex gap-1 border-b p-2">
            <LaneTab active={lane === "queue"} onClick={() => setLane("queue")} label="Queue" n={lanes.queue.length} />
            <LaneTab active={lane === "review"} onClick={() => setLane("review")} label="Review" n={lanes.review.length} />
            <LaneTab active={lane === "assigned"} onClick={() => setLane("assigned")} label="Assigned" n={lanes.assigned.length} />
          </div>
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2">
            {shown.length === 0 && <p className="p-4 text-sm text-muted-foreground">Nothing here.</p>}
            {shown.map((c) => (
              <CaseCard key={c.id} c={c} selected={c.id === selectedId} onSelect={setSelectedId} />
            ))}
          </div>
        </aside>

        {/* Centre: map */}
        <section className="relative min-h-0">
          <CaseMap cases={all.filter((c) => c.status === "open")} selectedId={selectedId} onSelect={setSelectedId} />
        </section>

        {/* Right: detail */}
        <aside className="min-h-0 overflow-y-auto border-l">
          <CaseDetail
            c={selected}
            onAssign={(id, team) => setLocalAssign((prev) => ({ ...prev, [id]: team }))}
          />
        </aside>
      </div>
    </div>
  )
}

function Stat({ label, value, className }: { label: string; value: number; className?: string }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <span className={cn("text-xl font-semibold tabular-nums", className)}>{value}</span>
      <span className="text-muted-foreground">{label}</span>
    </div>
  )
}

function LaneTab({ active, onClick, label, n }: { active: boolean; onClick: () => void; label: string; n: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex-1 rounded-md px-2 py-1 text-sm",
        active ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted",
      )}
    >
      {label} <span className="tabular-nums opacity-70">{n}</span>
    </button>
  )
}
