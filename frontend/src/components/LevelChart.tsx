import type { GaugeReading, Station } from "@/lib/types"
import { GAUGE_STATUS } from "@/lib/labels"

/** Readings over time for one station, with its flood levels as dashed lines. */
export function LevelChart({ station, readings }: { station: Station; readings: GaugeReading[] }) {
  if (readings.length === 0) {
    return <p className="text-sm text-muted-foreground">No readings for this station yet.</p>
  }
  const W = 360
  const H = 180
  const pad = { l: 36, r: 12, t: 10, b: 28 }
  const times = readings.map((r) => new Date(r.time).getTime())
  const t0 = Math.min(...times)
  const t1 = Math.max(...times)
  const levels = readings.map((r) => r.level)
  const yMax = Math.max(station.major * 1.15, ...levels) * 1.02
  const yMin = Math.max(0, Math.min(...levels, station.alert) * 0.8)
  const x = (t: number) => (t1 === t0 ? (pad.l + W - pad.r) / 2 : pad.l + ((t - t0) / (t1 - t0)) * (W - pad.l - pad.r))
  const y = (v: number) => pad.t + (1 - (v - yMin) / (yMax - yMin)) * (H - pad.t - pad.b)
  const path = readings.map((r, i) => `${i ? "L" : "M"}${x(new Date(r.time).getTime()).toFixed(1)},${y(r.level).toFixed(1)}`).join(" ")
  const lines = [
    { v: station.major, label: "Major", color: GAUGE_STATUS.major.hex },
    { v: station.minor, label: "Minor", color: GAUGE_STATUS.minor.hex },
    { v: station.alert, label: "Alert", color: GAUGE_STATUS.alert.hex },
  ]
  const fmtDay = (t: number) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" })

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Water level readings at ${station.station}`}>
      {lines.map((l) => (
        <g key={l.label}>
          <line x1={pad.l} x2={W - pad.r} y1={y(l.v)} y2={y(l.v)} stroke={l.color} strokeDasharray="4 3" strokeWidth="1" />
          <text x={W - pad.r} y={y(l.v) - 3} textAnchor="end" fontSize="9" fill={l.color}>
            {l.label} {l.v}
          </text>
        </g>
      ))}
      <line x1={pad.l} x2={pad.l} y1={pad.t} y2={H - pad.b} stroke="var(--border)" />
      <text x={pad.l - 6} y={y(yMax) + 8} textAnchor="end" fontSize="9" fill="var(--muted-foreground)">
        {yMax.toFixed(1)}
      </text>
      <text x={pad.l - 6} y={H - pad.b} textAnchor="end" fontSize="9" fill="var(--muted-foreground)">
        {yMin.toFixed(1)}
      </text>
      <text x={pad.l - 6} y={pad.t + (H - pad.t - pad.b) / 2} textAnchor="end" fontSize="9" fill="var(--muted-foreground)">
        {station.unit}
      </text>
      <defs>
        <linearGradient id="level-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5aa2ff" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#5aa2ff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {readings.length > 1 && (
        <path
          d={`${path} L${x(t1).toFixed(1)},${H - pad.b} L${x(t0).toFixed(1)},${H - pad.b} Z`}
          fill="url(#level-fill)"
        />
      )}
      <path d={path} fill="none" stroke="#5aa2ff" strokeWidth="2" strokeLinejoin="round" />
      {readings.map((r) => (
        <circle key={r.time} cx={x(new Date(r.time).getTime())} cy={y(r.level)} r="3" fill="#5aa2ff" stroke="#0a131f" strokeWidth="1.5">
          <title>
            {r.level} {station.unit}, {new Date(r.time).toLocaleString("en-GB")}
          </title>
        </circle>
      ))}
      <text x={pad.l} y={H - 8} fontSize="9" fill="var(--muted-foreground)">
        {fmtDay(t0)}
      </text>
      {t1 !== t0 && (
        <text x={W - pad.r} y={H - 8} textAnchor="end" fontSize="9" fill="var(--muted-foreground)">
          {fmtDay(t1)}
        </text>
      )}
    </svg>
  )
}
