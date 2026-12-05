import { useCallback, useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { BarChart3, Upload, Waves } from "lucide-react"
import type { Case } from "@/lib/types"
import { assignCase, fetchCases, resolveCase, retryCase } from "@/lib/api"
import { PRIORITY, byUrgency, isReading } from "@/lib/labels"
import { SAMPLE_CASES } from "@/lib/sampleCases"
import { CaseCard } from "@/components/CaseCard"
import { CaseDetail } from "@/components/CaseDetail"
import { CaseMap } from "@/components/CaseMap"
import { cn } from "@/lib/utils"

const REFRESH_MS = 5000
type Lane = "queue" | "review" | "assigned"

export default function DashboardPage() {
  const [cases, setCases] = useState<Case[]>([])
  const [offline, setOffline] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [lane, setLane] = useState<Lane>("queue")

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

  const all = cases

  // Replace one case in the list with the version the backend returned.
  const upsert = (updated: Case) => setCases((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))

  async function onAssign(id: string, team: string) {
    if (offline) {
      // Sample mode: no backend, so only change it on screen.
      setCases((prev) => prev.map((c) => (c.id === id ? { ...c, status: "assigned", assigned_team: team } : c)))
      return
    }
    upsert(await assignCase(id, team))
  }

  async function onResolve(id: string) {
    if (offline) {
      setCases((prev) => prev.map((c) => (c.id === id ? { ...c, status: "resolved" } : c)))
      return
    }
    upsert(await resolveCase(id))
  }

  async function onRetry(id: string) {
    if (offline) return
    upsert(await retryCase(id))
  }

  const lanes = useMemo(() => {
    const open = all.filter((c) => c.status === "open")
    return {
      queue: open.filter((c) => !c.needs_review).sort(byUrgency),
      review: open.filter((c) => c.needs_review).sort(byUrgency),
      assigned: all.filter((c) => c.status !== "open").sort(byUrgency),
    }
  }, [all])

  const stats = {
    reading: all.filter(isReading).length,
    open: all.filter((c) => c.status === "open").length,
    critical: all.filter((c) => c.status === "open" && c.priority === 1).length,
    merged: all.reduce((n, c) => n + Math.max(0, c.merged_count - 1), 0),
    review: lanes.review.length,
  }

  const selected = all.find((c) => c.id === selectedId)
  const shown = lanes[lane]

  return (
    <div className="flex h-full flex-col">
      {/* Title and quick actions */}
      <div className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-3 border-b bg-card px-4 py-3.5">
        <div>
          <h1 className="text-xl font-semibold">Dashboard</h1>
          <p className="text-[13px] text-muted-foreground">Requests ranked by urgency. Updates every few seconds.</p>
        </div>
        <div className="ml-auto flex gap-5">
          <QuickAction to="/console/import" icon={Upload} label="Import chat" />
          <QuickAction to="/console/rivers" icon={Waves} label="Add reading" />
          <QuickAction to="/console/stats" icon={BarChart3} label="Statistics" />
        </div>
      </div>

      {/* Live counts */}
      <div className="flex shrink-0 flex-wrap items-center gap-x-8 gap-y-1 border-b bg-card px-4 py-2.5">
        <Stat label="open" value={stats.open} />
        <Stat label="critical" value={stats.critical} color="#d92d20" />
        <Stat label="need review" value={stats.review} color="#7a4d00" />
        <Stat label="duplicates merged" value={stats.merged} />
        <Stat label="waiting for AI" value={stats.reading} color="#1f5fad" />
        {offline && (
          <span className="ml-auto rounded-md bg-alert-tint px-2 py-1 text-xs text-alert-text">
            Can't reach the backend. Showing sample cases.
          </span>
        )}
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[300px_minmax(0,1fr)_340px] 2xl:grid-cols-[360px_minmax(0,1fr)_400px]">
        {/* Left: queue */}
        <aside className="flex min-h-0 flex-col border-r bg-card">
          <div className="flex border-b px-2" role="tablist" aria-label="Case lanes">
            <LaneTab active={lane === "queue"} onClick={() => setLane("queue")} label="Queue" n={lanes.queue.length} />
            <LaneTab active={lane === "review"} onClick={() => setLane("review")} label="Review" n={lanes.review.length} />
            <LaneTab active={lane === "assigned"} onClick={() => setLane("assigned")} label="Assigned" n={lanes.assigned.length} />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {shown.length === 0 && <p className="p-6 text-sm text-muted-foreground">{EMPTY[lane]}</p>}
            {shown.map((c) => (
              <CaseCard key={c.id} c={c} selected={c.id === selectedId} onSelect={setSelectedId} />
            ))}
          </div>
        </aside>

        {/* Centre: map */}
        <section className="relative min-h-0">
          <CaseMap cases={all.filter((c) => c.status === "open")} selectedId={selectedId} onSelect={setSelectedId} />
          <Legend unplaced={all.filter((c) => c.status === "open" && c.lat === null).length} />
        </section>

        {/* Right: detail */}
        <aside className="min-h-0 overflow-y-auto border-l bg-card">
          <CaseDetail c={selected} onAssign={onAssign} onRetry={onRetry} onResolve={onResolve} />
        </aside>
      </div>
    </div>
  )
}

function QuickAction({ to, icon: Icon, label }: { to: string; icon: typeof Upload; label: string }) {
  return (
    <Link to={to} className="group flex flex-col items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
      <span className="flex size-10 items-center justify-center rounded-full bg-primary text-white transition-colors group-hover:bg-navy">
        <Icon className="size-[18px]" aria-hidden />
      </span>
      {label}
    </Link>
  )
}

const EMPTY: Record<Lane, string> = {
  queue: "No open cases. New requests appear here within a few seconds.",
  review: "Nothing needs review. Cases the AI is unsure about land here.",
  assigned: "No cases assigned yet. Assign a team from a case's details.",
}

function Stat({ label, value, color }: { label: string; value: number; color?: string }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <span className="text-xl font-bold tabular-nums" style={color && value > 0 ? { color } : undefined}>
        {value}
      </span>
      <span className="text-sm text-muted-foreground">{label}</span>
    </div>
  )
}

function LaneTab({ active, onClick, label, n }: { active: boolean; onClick: () => void; label: string; n: number }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        "-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm transition-colors",
        active ? "border-primary font-semibold text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
      <span className="rounded bg-secondary px-1.5 text-xs tabular-nums text-muted-foreground">{n}</span>
    </button>
  )
}

function Legend({ unplaced }: { unplaced: number }) {
  return (
    <div className="pointer-events-none absolute bottom-4 left-4 z-[500] rounded-md border bg-card/95 px-3 py-2 text-xs">
      <div className="flex gap-3">
        {([1, 2, 3, 4] as const).map((p) => (
          <span key={p} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ backgroundColor: PRIORITY[p].hex }} />
            {PRIORITY[p].label}
          </span>
        ))}
      </div>
      {unplaced > 0 && (
        <p className="mt-1.5 text-muted-foreground">
          {unplaced} open {unplaced === 1 ? "case has" : "cases have"} no location yet and {unplaced === 1 ? "is" : "are"} only in the queue
        </p>
      )}
    </div>
  )
}
