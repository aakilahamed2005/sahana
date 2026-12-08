import { GAUGE_STATUS } from "@/lib/labels"
import type { GaugeStatus } from "@/lib/types"

interface Props {
  level: number | null
  alert: number
  minor: number
  major: number
  status: GaugeStatus
}

/** The water level as a bar, with the station's alert, minor and major flood levels marked on it. */
export function GaugeBar({ level, alert, minor, major, status }: Props) {
  const top = Math.max(major * 1.25, (level ?? 0) * 1.05)
  const pos = (v: number) => `${Math.min(100, Math.max(0, (v / top) * 100))}%`
  const marks = [
    { v: alert, color: GAUGE_STATUS.alert.hex, name: "Alert" },
    { v: minor, color: GAUGE_STATUS.minor.hex, name: "Minor flood" },
    { v: major, color: GAUGE_STATUS.major.hex, name: "Major flood" },
  ]
  return (
    <div className="relative h-2.5 w-full rounded-full bg-secondary" role="img" aria-label={level === null ? "No reading" : `${level} against major flood level ${major}`}>
      {level !== null && (
        <div
          className="grow-x absolute inset-y-0 left-0 rounded-full"
          style={{
            width: pos(level),
            backgroundColor: GAUGE_STATUS[status].hex,
            boxShadow: status === "major" || status === "minor" ? `0 0 12px ${GAUGE_STATUS[status].hex}66` : undefined,
          }}
        />
      )}
      {marks.map((m) => (
        <span
          key={m.name}
          title={`${m.name}: ${m.v}`}
          className="absolute -top-1 h-[18px] w-0.5 rounded-full opacity-80"
          style={{ left: pos(m.v), backgroundColor: m.color }}
        />
      ))}
    </div>
  )
}
