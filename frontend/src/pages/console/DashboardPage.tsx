import { useCallback, useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { BarChart3, Upload, Waves, Zap } from "lucide-react"
import type { Case } from "@/lib/types"
import { assignCase, fetchCase, fetchCases, resolveCase, retryCase, submitMessage } from "@/lib/api"
import { PRIORITY, byUrgency, isReading } from "@/lib/labels"
import { SAMPLE_CASES } from "@/lib/sampleCases"
import { CaseCard } from "@/components/CaseCard"
import { CaseDetail } from "@/components/CaseDetail"
import { CaseMap } from "@/components/CaseMap"
import { CountUp, LiveDot } from "@/components/ui-bits"
import { cn } from "@/lib/utils"

const REFRESH_MS = 5000
const FAST_REFRESH_MS = 2000
type Lane = "queue" | "review" | "assigned"

const SURGE_INITIAL_REPORTS = [
  "අම්මට ඇවිදින්න බෑ, අපි වහලේ උඩ ඉන්නේ. ඉක්මනට බෝට්ටුවක් එවන්න. වැල්ලම්පිටිය පාලම ළඟ.",
  "අපේ ගෙදරට වතුර එනවා. අපි 5 දෙනෙක් ඉන්නවා, ළමයි දෙන්නෙකුත් ඉන්නවා. කැලණිය පන්සල ළඟ.",
  "அப்பாவுக்கு டயாலிசிஸ் தேவை, மருத்துவமனைக்கு போக வழி இல்லை. கொலன்னாவ.",
  "Badulla town - cracks in the wall and mud coming down the hill behind our house, 4 families still inside, no power.",
  "We are stuck, water up to our chest, 3 people including a baby. Please come fast.",
]

const SURGE_KELANIYA_DUPLICATE =
  "My neighbour near Kelaniya temple has water entering the house, 5 people including 2 children."

export default function DashboardPage() {
  const [cases, setCases] = useState<Case[]>([])
  const [offline, setOffline] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [lane, setLane] = useState<Lane>("queue")
  const [simulating, setSimulating] = useState(false)
  const [surgeError, setSurgeError] = useState("")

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

  const hasReading = cases.some(isReading)

  // Poll the API faster while cases are actively being processed.
  useEffect(() => {
    void load()
    const t = setInterval(() => void load(), hasReading || simulating ? FAST_REFRESH_MS : REFRESH_MS)
    return () => clearInterval(t)
  }, [load, hasReading, simulating])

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

  async function onSimulateSurge() {
    if (simulating) return
    setSimulating(true)
    setSurgeError("")
    try {
      const sent = await Promise.all(SURGE_INITIAL_REPORTS.map((text) => submitMessage({ text })))
      await load()

      // Wait briefly for the first Kelaniya report to finish processing so the duplicate merges cleanly.
      const kelaniyaPrimary = sent[1]
      if (kelaniyaPrimary) {
        for (let i = 0; i < 15; i += 1) {
          await new Promise((resolve) => setTimeout(resolve, 1500))
          const latest = await fetchCase(kelaniyaPrimary.id)
          if (latest.ai_status === "done" || latest.ai_status === "failed") break
        }
      }

      await submitMessage({ text: SURGE_KELANIYA_DUPLICATE })
      await load()
    } catch (e) {
      setSurgeError(e instanceof Error ? e.message : "Could not send simulated flood surge.")
    } finally {
      setSimulating(false)
    }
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
      <div className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-3 border-b bg-navy/80 px-5 py-4 backdrop-blur">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold tracking-tight">Dashboard</h1>
            {!offline && <LiveDot />}
          </div>
          <p className="mt-0.5 text-[13px] text-muted-foreground">Requests ranked by urgency. Updates every few seconds.</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-5">
          <button
            type="button"
            onClick={() => void onSimulateSurge()}
            disabled={simulating || offline}
            title="Demo only: sends 6 made-up flood messages, including one duplicate"
            className="flex items-center gap-2 rounded-full border border-emergency/40 bg-emergency-tint px-4 py-2 text-xs font-semibold text-emergency-text transition-colors hover:border-emergency/70 hover:bg-emergency/25 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Zap className={cn("size-3.5", simulating && "animate-pulse")} aria-hidden />
            {simulating ? "Simulating surge…" : "Simulate flood surge"}
          </button>
          <QuickAction to="/console/import" icon={Upload} label="Import chat" />
          <QuickAction to="/console/rivers" icon={Waves} label="Add reading" />
          <QuickAction to="/console/stats" icon={BarChart3} label="Statistics" />
        </div>
      </div>
      {surgeError && (
        <div className="border-b bg-emergency-tint px-4 py-1.5 text-xs text-emergency-text">{surgeError}</div>
      )}

      {/* Live counts */}
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b bg-navy/60 px-5 py-3">
        <Stat label="open" value={stats.open} />
        <Stat label="critical" value={stats.critical} color="#ff9b92" />
        <Stat label="need review" value={stats.review} color="#fcd27e" />
        <Stat label="duplicates merged" value={stats.merged} />
        <Stat label="waiting for AI" value={stats.reading} color="#a9cdff" />
        {offline && (
          <span className="ml-auto rounded-lg bg-alert-tint px-2.5 py-1.5 text-xs text-alert-text">
            Can't reach the backend. Showing sample cases.
          </span>
        )}
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)_340px] 2xl:grid-cols-[360px_minmax(0,1fr)_400px]">
        {/* Left: queue */}
        <aside className="flex max-h-[60vh] min-h-0 flex-col border-r bg-card/90 lg:max-h-none">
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
        <section className="relative min-h-[380px] lg:min-h-0">
          <CaseMap cases={all.filter((c) => c.status === "open")} selectedId={selectedId} onSelect={setSelectedId} />
          <Legend unplaced={all.filter((c) => c.status === "open" && c.lat === null).length} />
        </section>

        {/* Right: detail */}
        <aside className="min-h-0 overflow-y-auto border-l bg-card/90">
          <CaseDetail c={selected} onAssign={onAssign} onRetry={onRetry} onResolve={onResolve} />
        </aside>
      </div>
    </div>
  )
}

function QuickAction({ to, icon: Icon, label }: { to: string; icon: typeof Upload; label: string }) {
  return (
    <Link to={to} className="group flex flex-col items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground">
      <span className="flex size-10 items-center justify-center rounded-full border border-primary/30 bg-accent text-primary transition-all duration-200 group-hover:-translate-y-0.5 group-hover:bg-primary group-hover:text-primary-foreground">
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
    <div className="flex items-baseline gap-2 rounded-xl border bg-card/70 px-3.5 py-2">
      <span className="text-xl font-bold tracking-tight tabular-nums" style={color && value > 0 ? { color } : undefined}>
        <CountUp value={value} duration={600} />
      </span>
      <span className="text-[13px] text-muted-foreground">{label}</span>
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
      <span className={cn("rounded-md px-1.5 text-xs tabular-nums", active ? "bg-primary/20 text-accent-foreground" : "bg-secondary text-muted-foreground")}>{n}</span>
    </button>
  )
}

function Legend({ unplaced }: { unplaced: number }) {
  return (
    <div className="glass pointer-events-none absolute bottom-4 left-4 z-[500] rounded-xl border border-white/10 px-3.5 py-2.5 text-xs">
      <div className="flex gap-3">
        {([1, 2, 3, 4] as const).map((p) => (
          <span key={p} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full ring-2 ring-black/40" style={{ backgroundColor: PRIORITY[p].hex }} />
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
