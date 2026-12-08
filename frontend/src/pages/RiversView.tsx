import { useEffect, useMemo, useState } from "react"
import { ArrowDown, ArrowRight, ArrowUp, ExternalLink } from "lucide-react"
import type { FloodEvent, GaugeReading, GaugeStatus, Station } from "@/lib/types"
import { addGaugeReading, fetchFloodEvents, fetchStationReadings, fetchStations } from "@/lib/api"
import { GAUGE_STATUS, formatDateTime } from "@/lib/labels"
import { GaugeBar } from "@/components/GaugeBar"
import { LevelChart } from "@/components/LevelChart"
import { CountUp, PageHeader, Panel } from "@/components/ui-bits"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const ORDER: GaugeStatus[] = ["major", "minor", "alert", "normal", "no_reading"]

/** River levels. The public sees it read-only; in the console, coordinators can add readings. */
export default function RiversView({ canEdit = false }: { canEdit?: boolean }) {
  const [stations, setStations] = useState<Station[]>([])
  const [asOf, setAsOf] = useState<string | null>(null)
  const [events, setEvents] = useState<FloodEvent[]>([])
  const [error, setError] = useState("")
  const [statusFilter, setStatusFilter] = useState<GaugeStatus | null>(null)
  const [basin, setBasin] = useState("")
  const [query, setQuery] = useState("")
  const [selectedId, setSelectedId] = useState<string | null>(null)

  async function load() {
    try {
      const r = await fetchStations()
      setStations(r.stations)
      setAsOf(r.latest_reading_at)
      setError("")
      setSelectedId((cur) => cur ?? mostSevere(r.stations)?.id ?? null)
    } catch {
      setError("Can't reach the server, so river levels can't be shown. Check that the backend is running.")
    }
  }

  useEffect(() => {
    void load()
    fetchFloodEvents().then(setEvents).catch(() => setEvents([]))
  }, [])

  const basins = useMemo(() => Array.from(new Set(stations.map((s) => s.basin))), [stations])
  const counts = useMemo(() => {
    const c: Record<GaugeStatus, number> = { major: 0, minor: 0, alert: 0, normal: 0, no_reading: 0 }
    stations.forEach((s) => (c[s.status] += 1))
    return c
  }, [stations])

  const shown = stations.filter(
    (s) =>
      (!statusFilter || s.status === statusFilter) &&
      (!basin || s.basin === basin) &&
      (!query || `${s.station} ${s.river} ${s.basin}`.toLowerCase().includes(query.toLowerCase())),
  )
  const grouped = basins
    .map((b) => ({
      basin: b,
      rows: shown
        .filter((s) => s.basin === b)
        .sort((x, y) => GAUGE_STATUS[x.status].rank - GAUGE_STATUS[y.status].rank || (y.pct_of_major ?? -1) - (x.pct_of_major ?? -1)),
    }))
    .filter((g) => g.rows.length > 0)
    // Basins with the worst station first
    .sort((a, b) => GAUGE_STATUS[a.rows[0].status].rank - GAUGE_STATUS[b.rows[0].status].rank)

  const selected = stations.find((s) => s.id === selectedId)

  return (
    <div className={cn("mx-auto max-w-7xl px-4 sm:px-6", canEdit ? "py-6 lg:py-8" : "pt-12 pb-16")}>
      <PageHeader
        title="River levels"
        intro="Water levels at the Irrigation Department's river gauging stations, compared with each station's alert, minor flood and major flood levels."
      >
        {asOf && (
          <p className="text-sm text-muted-foreground">
            Latest reading <span className="font-medium text-foreground">{formatDateTime(asOf)}</span>
          </p>
        )}
      </PageHeader>

      {error && <p className="mb-6 rounded-xl bg-alert-tint px-4 py-3 text-sm text-alert-text">{error}</p>}

      {/* Status counts double as filters */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {ORDER.map((k) => {
          const active = statusFilter === k
          return (
            <button
              key={k}
              type="button"
              aria-pressed={active}
              onClick={() => setStatusFilter(active ? null : k)}
              className={cn(
                "relative overflow-hidden rounded-2xl border bg-card/80 px-4 py-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-foreground/25",
                active && "border-primary/60 ring-2 ring-primary/40",
              )}
            >
              <span className="flex items-center gap-2 text-sm text-muted-foreground">
                <span className="size-2.5 rounded-full" style={{ backgroundColor: GAUGE_STATUS[k].hex, boxShadow: counts[k] && (k === "major" || k === "minor") ? `0 0 10px ${GAUGE_STATUS[k].hex}` : undefined }} />
                {GAUGE_STATUS[k].label}
              </span>
              <span
                className="mt-1.5 block text-3xl font-bold tracking-tight tabular-nums"
                style={counts[k] && k !== "normal" && k !== "no_reading" ? { color: GAUGE_STATUS[k].text } : undefined}
              >
                <CountUp value={counts[k]} />
              </span>
            </button>
          )
        })}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <Panel
          title={`Stations (${shown.length})`}
          action={
            <div className="flex gap-2">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search station or river"
                className="h-9 w-44 rounded-lg border border-input bg-background/60 px-3 text-sm outline-none transition-colors focus:border-primary"
              />
              <select
                value={basin}
                onChange={(e) => setBasin(e.target.value)}
                className="h-9 rounded-lg border border-input bg-background/60 px-2 text-sm"
                aria-label="River basin"
              >
                <option value="">All basins</option>
                {basins.map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            </div>
          }
          className="min-w-0"
        >
          <div className="-m-4">
            <div className="hidden grid-cols-[minmax(0,1.3fr)_minmax(0,1.6fr)_88px_112px] gap-4 border-b px-4 py-2 text-xs text-muted-foreground md:grid">
              <span>Station</span>
              <span>Level against flood thresholds</span>
              <span className="text-right">Level</span>
              <span>Status</span>
            </div>
            {grouped.length === 0 && <p className="p-4 text-sm text-muted-foreground">No stations match.</p>}
            {grouped.map((g) => (
              <div key={g.basin}>
                <p className="bg-white/[0.025] px-4 py-1.5 text-xs font-semibold text-muted-foreground">{g.basin}</p>
                {g.rows.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedId(s.id)}
                    className={cn(
                      "grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-b px-4 py-3 text-left transition-colors last:border-b-0 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.6fr)_88px_112px]",
                      s.id === selectedId ? "bg-accent" : "hover:bg-white/[0.03]",
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{s.station}</span>
                      <span className="block truncate text-xs text-muted-foreground">{s.river}</span>
                    </span>
                    <span className="order-last col-span-2 md:order-none md:col-span-1">
                      <GaugeBar level={s.latest?.level ?? null} alert={s.alert} minor={s.minor} major={s.major} status={s.status} />
                    </span>
                    <span className="text-right text-sm tabular-nums">
                      {s.latest ? (
                        <>
                          {s.latest.level.toFixed(2)} <span className="text-muted-foreground">{s.unit}</span>
                          <Trend trend={s.trend} />
                        </>
                      ) : (
                        <span className="text-muted-foreground">–</span>
                      )}
                    </span>
                    <StatusPill status={s.status} className="hidden md:inline-flex" />
                  </button>
                ))}
              </div>
            ))}
          </div>
        </Panel>

        <div className={cn("space-y-6 lg:sticky lg:self-start", canEdit ? "lg:top-6" : "lg:top-28")}>
          {selected ? <StationDetail station={selected} onAdded={load} canEdit={canEdit} /> : null}
        </div>
      </div>

      {events.map((ev) => (
        <EventPanel key={ev.id} event={ev} />
      ))}

      <p className="mt-8 text-xs leading-relaxed text-muted-foreground">
        Thresholds and readings come from reports published by the Irrigation Department's Hydrology and Disaster Management
        Division. Always follow official warnings from the Disaster Management Centre (117).
      </p>
    </div>
  )
}

function mostSevere(list: Station[]): Station | undefined {
  return [...list].sort(
    (a, b) => GAUGE_STATUS[a.status].rank - GAUGE_STATUS[b.status].rank || (b.pct_of_major ?? -1) - (a.pct_of_major ?? -1),
  )[0]
}

function StatusPill({ status, className }: { status: GaugeStatus; className?: string }) {
  const s = GAUGE_STATUS[status]
  return (
    <span
      className={cn("inline-flex w-fit items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold", className)}
      style={{ backgroundColor: s.tint, color: s.text }}
    >
      <span className="size-1.5 rounded-full" style={{ backgroundColor: s.hex }} />
      {s.label}
    </span>
  )
}

function Trend({ trend }: { trend: Station["trend"] }) {
  if (!trend) return null
  const Icon = trend === "rising" ? ArrowUp : trend === "falling" ? ArrowDown : ArrowRight
  return (
    <Icon
      className={cn("ml-1 inline size-3.5 align-[-2px]", trend === "rising" ? "text-emergency-text" : "text-muted-foreground")}
      aria-label={trend}
    />
  )
}

function StationDetail({ station, onAdded, canEdit }: { station: Station; onAdded: () => void; canEdit: boolean }) {
  const [readings, setReadings] = useState<GaugeReading[]>([])
  const [level, setLevel] = useState("")
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState("")

  useEffect(() => {
    setMsg("")
    fetchStationReadings(station.id).then(setReadings).catch(() => setReadings([]))
  }, [station.id, station.latest?.time])

  async function save() {
    const v = parseFloat(level)
    if (!Number.isFinite(v)) {
      setMsg(`Enter the level in ${station.unit === "ft" ? "feet" : "metres"}, for example 6.25.`)
      return
    }
    setSaving(true)
    try {
      await addGaugeReading(station.id, v)
      setLevel("")
      setMsg("Reading saved.")
      onAdded()
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Couldn't save the reading.")
    } finally {
      setSaving(false)
    }
  }

  const sources = Array.from(new Map(readings.filter((r) => r.source_url).map((r) => [r.source_url, r.source])).entries())

  return (
    <Panel title={station.station} action={<StatusPill status={station.status} />}>
      <p className="-mt-1 text-sm text-muted-foreground">
        {station.river}, {station.basin} basin
      </p>

      <div className="mt-4 flex items-end gap-6">
        <div>
          <p className="text-xs text-muted-foreground">Latest level</p>
          <p className="text-3xl font-bold tabular-nums">
            {station.latest ? station.latest.level.toFixed(2) : "–"}
            <span className="ml-1 text-base font-medium text-muted-foreground">{station.unit}</span>
          </p>
        </div>
        {station.pct_of_major !== null && (
          <div>
            <p className="text-xs text-muted-foreground">Of major flood level</p>
            <p className="text-xl font-semibold tabular-nums" style={{ color: GAUGE_STATUS[station.status].text }}>
              {station.pct_of_major}%
            </p>
          </div>
        )}
      </div>
      {station.latest && (
        <p className="mt-1 text-xs text-muted-foreground">
          {formatDateTime(station.latest.time)}
          {station.trend && `, ${station.trend}`}
        </p>
      )}

      <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
        {(["alert", "minor", "major"] as const).map((k) => (
          <div key={k} className="rounded-lg px-2 py-2" style={{ backgroundColor: GAUGE_STATUS[k].tint }}>
            <dt className="text-xs" style={{ color: GAUGE_STATUS[k].text }}>
              {GAUGE_STATUS[k].label}
            </dt>
            <dd className="text-sm font-semibold tabular-nums" style={{ color: GAUGE_STATUS[k].text }}>
              {station[k]} {station.unit}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-5">
        <p className="mb-2 text-sm font-medium">Readings</p>
        <LevelChart station={station} readings={readings} />
      </div>

      {sources.length > 0 && (
        <div className="mt-4">
          <p className="mb-1 text-xs font-medium text-muted-foreground">Sources</p>
          <ul className="space-y-1">
            {sources.map(([url, name]) => (
              <li key={url}>
                <a href={url ?? "#"} target="_blank" rel="noreferrer" className="inline-flex items-start gap-1 text-xs text-primary hover:underline">
                  <ExternalLink className="mt-0.5 size-3 shrink-0" aria-hidden />
                  {name}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {canEdit && (
      <div className="mt-5 border-t pt-4">
        <p className="text-sm font-medium">Add a reading</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Type the level from the latest Irrigation Department report.
        </p>
        <div className="mt-2 flex gap-2">
          <input
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            inputMode="decimal"
            placeholder={`Level in ${station.unit}`}
            className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-background/60 px-3 text-sm tabular-nums outline-none transition-colors focus:border-primary"
          />
          <Button className="h-10 rounded-lg" onClick={save} disabled={saving}>
            Save reading
          </Button>
        </div>
        {msg && <p className="mt-1.5 text-xs text-muted-foreground">{msg}</p>}
      </div>
      )}
    </Panel>
  )
}

function EventPanel({ event }: { event: FloodEvent }) {
  const start = new Date(event.start).toLocaleDateString("en-GB", { day: "numeric", month: "short" })
  const end = new Date(event.end).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
  const maxPct = Math.max(130, ...event.peaks.map((p) => p.pct_of_major))
  const top = event.peaks.slice(0, 12)
  return (
    <Panel
      className="mt-6"
      title={`Past flood: ${event.name}, ${start} to ${end}`}
      action={
        <a href={event.source_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
          <ExternalLink className="size-3" aria-hidden />
          About this event
        </a>
      }
    >
      <p className="max-w-3xl text-sm text-muted-foreground">{event.summary}</p>
      <p className="mt-4 mb-3 text-sm font-medium">
        Highest published reading at each station, as a share of its major flood level
      </p>
      <ul className="space-y-2">
        {top.map((p) => (
          <li key={p.station_id} className="grid grid-cols-[minmax(0,11rem)_1fr_4.5rem] items-center gap-3 text-sm">
            <span className="min-w-0">
              <span className="block truncate font-medium">{p.station}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {p.peak} {p.unit}, {new Date(p.peak_time).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
              </span>
            </span>
            <span className="relative h-3 rounded-full bg-secondary">
              <span
                className="absolute inset-y-0 left-0 rounded-full"
                style={{ width: `${(p.pct_of_major / maxPct) * 100}%`, backgroundColor: GAUGE_STATUS[p.status].hex }}
              />
              {/* The major flood line: 100% */}
              <span
                className="absolute -top-1 h-5 w-0.5 bg-foreground/60"
                style={{ left: `${(100 / maxPct) * 100}%` }}
                title="Major flood level"
              />
            </span>
            <span className="text-right tabular-nums" style={{ color: p.pct_of_major >= 100 ? GAUGE_STATUS.major.hex : undefined }}>
              {p.pct_of_major}%
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">
        The dark line marks the major flood level (100%). Readings come from published reports, so the true peak at some
        stations may have been higher.
      </p>
    </Panel>
  )
}
