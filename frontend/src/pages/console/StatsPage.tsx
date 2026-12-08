import { useEffect, useMemo, useState } from "react"
import type { Case } from "@/lib/types"
import { fetchCases } from "@/lib/api"
import { LANGUAGE, LOCATION_CHECK, NEED, PRIORITY, VULNERABLE } from "@/lib/labels"
import { SAMPLE_CASES } from "@/lib/sampleCases"
import { BarList, PageHeader, Panel, StatTile } from "@/components/ui-bits"

const HOURS = 24

export default function StatsPage() {
  const [cases, setCases] = useState<Case[]>([])
  const [offline, setOffline] = useState(false)

  useEffect(() => {
    const load = () =>
      fetchCases()
        .then((c) => {
          setCases(c)
          setOffline(false)
        })
        .catch(() => {
          setCases(SAMPLE_CASES)
          setOffline(true)
        })
    void load()
    const t = setInterval(load, 15000)
    return () => clearInterval(t)
  }, [])

  const s = useMemo(() => summarise(cases), [cases])

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
      <PageHeader title="Statistics" intro="Every help request received, and where things stand. Updates every 15 seconds.">
        {offline && (
          <span className="rounded-lg bg-alert-tint px-2.5 py-1.5 text-xs text-alert-text">Can't reach the backend. Showing sample cases.</span>
        )}
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatTile label="Requests" value={s.total} note={`${s.last24} in the last 24 hours`} />
        <StatTile label="Open" value={s.open} note="No team sent yet" />
        <StatTile label="Critical and open" value={s.critical} color={s.critical ? PRIORITY[1].text : undefined} />
        <StatTile label="People reported" value={s.people} note="Total from all requests" />
        <StatTile label="Teams sent" value={s.assigned} note={`${s.resolved} reported helped`} />
        <StatTile label="Need a person to check" value={s.review} color={s.review ? "#fcd27e" : undefined} note="Unclear location or AI unsure" />
      </div>

      <Panel title={`Requests per hour, last ${HOURS} hours`} className="mt-6">
        <HourChart buckets={s.hourly} />
      </Panel>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Panel title="By district">
          <BarList rows={s.byDistrict} empty="No districts yet." />
        </Panel>
        <Panel title="What people need">
          <BarList rows={s.byNeed} />
        </Panel>
        <Panel title="Vulnerable people mentioned">
          <BarList rows={s.byVulnerable} color="#fb8a3c" />
        </Panel>
        <Panel title="By priority">
          <BarList rows={s.byPriority} />
        </Panel>
        <Panel title="Language of the request">
          <BarList rows={s.byLanguage} />
        </Panel>
        <Panel title="Location check">
          <BarList rows={s.byLocationCheck} />
        </Panel>
      </div>
    </div>
  )
}

function count<T extends string>(items: T[]): Map<T, number> {
  const m = new Map<T, number>()
  items.forEach((i) => m.set(i, (m.get(i) ?? 0) + 1))
  return m
}

function toRows<T extends string>(m: Map<T, number>, label: (k: T) => string, color?: (k: T) => string) {
  return Array.from(m.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => ({ label: label(k), value: v, color: color?.(k) }))
}

function summarise(cases: Case[]) {
  const now = Date.now()
  const hourly = Array.from({ length: HOURS }, (_, i) => {
    const start = now - (HOURS - i) * 3600_000
    return {
      start,
      value: cases.filter((c) => {
        const t = new Date(c.created_at).getTime()
        return t >= start && t < start + 3600_000
      }).length,
    }
  })
  const done = cases.filter((c) => c.ai_status === "done")
  return {
    total: cases.length,
    last24: cases.filter((c) => now - new Date(c.created_at).getTime() < 86400_000).length,
    open: cases.filter((c) => c.status === "open").length,
    critical: cases.filter((c) => c.status === "open" && c.priority === 1 && c.ai_status === "done").length,
    people: cases.reduce((n, c) => n + (c.people_count ?? c.form_people_count ?? 0), 0),
    assigned: cases.filter((c) => c.status === "assigned" || c.status === "resolved").length,
    resolved: cases.filter((c) => c.status === "resolved").length,
    review: cases.filter((c) => c.status === "open" && (c.needs_review || c.ai_status === "failed")).length,
    hourly,
    byDistrict: toRows(count(cases.map((c) => c.district ?? "Not known")), (k) => k),
    byNeed: toRows(count(done.flatMap((c) => c.needs)), (k) => NEED[k]),
    byVulnerable: toRows(count(done.flatMap((c) => c.vulnerable)), (k) => VULNERABLE[k]),
    byPriority: toRows(
      count(done.map((c) => String(c.priority) as "1" | "2" | "3" | "4" | "5")),
      (k) => PRIORITY[Number(k) as Case["priority"]].label,
      (k) => PRIORITY[Number(k) as Case["priority"]].hex,
    ),
    byLanguage: toRows(count(done.map((c) => c.language ?? "en")), (k) => LANGUAGE[k]),
    byLocationCheck: toRows(count(done.map((c) => c.location_check ?? "none")), (k) => LOCATION_CHECK[k].title),
  }
}

function HourChart({ buckets }: { buckets: { start: number; value: number }[] }) {
  const max = Math.max(1, ...buckets.map((b) => b.value))
  return (
    <div>
      <div className="flex h-36 items-end gap-1">
        {buckets.map((b) => (
          <div key={b.start} className="group relative flex h-full flex-1 items-end">
            <div
              className="grow-y w-full rounded-t-md bg-gradient-to-t from-primary/50 to-primary transition-[filter] group-hover:brightness-125"
              style={{ height: `${(b.value / max) * 100}%`, minHeight: b.value ? 3 : 0 }}
              title={`${new Date(b.start).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}: ${b.value}`}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted-foreground">
        <span>{HOURS} hours ago</span>
        <span>Now</span>
      </div>
    </div>
  )
}
