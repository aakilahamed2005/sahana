import { useEffect, useRef, useState, type ReactNode } from "react"
import { cn } from "@/lib/utils"

/** A titled panel on dashboard pages. */
export function Panel({
  title,
  action,
  children,
  className,
}: {
  title?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn("rounded-2xl border bg-card/80", className)}>
      {(title || action) && (
        <div className="flex items-center gap-3 border-b px-5 py-3.5">
          {title && <h2 className="text-sm font-semibold">{title}</h2>}
          {action && <div className="ml-auto">{action}</div>}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  )
}

/** One headline number. */
export function StatTile({
  label,
  value,
  note,
  color,
}: {
  label: string
  value: ReactNode
  note?: ReactNode
  color?: string
}) {
  return (
    <div className="rounded-2xl border bg-card/80 px-5 py-4 transition-colors hover:border-primary/30">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1.5 text-3xl font-bold tracking-tight tabular-nums" style={color ? { color } : undefined}>
        {typeof value === "number" ? <CountUp value={value} /> : value}
      </p>
      {note && <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>}
    </div>
  )
}

/** Horizontal bars for a ranked list (districts, needs). */
export function BarList({
  rows,
  color = "#5aa2ff",
  empty = "Nothing yet.",
}: {
  rows: { label: string; value: number; color?: string }[]
  color?: string
  empty?: string
}) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,9rem)_1fr_2.5rem] items-center gap-3 text-sm">
          <span className="truncate">{r.label}</span>
          <span className="h-2 overflow-hidden rounded-full bg-secondary">
            <span
              className="grow-x block h-full rounded-full"
              style={{ width: `${(r.value / max) * 100}%`, backgroundColor: r.color ?? color }}
            />
          </span>
          <span className="text-right tabular-nums text-muted-foreground">{r.value}</span>
        </li>
      ))}
    </ul>
  )
}

export function PageHeader({ title, intro, children }: { title: string; intro?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end gap-4 pb-6">
      <div className="min-w-0 flex-1">
        <h1 className="text-[28px] font-bold tracking-tight">{title}</h1>
        {intro && <p className="mt-1.5 max-w-3xl text-[15px] leading-relaxed text-muted-foreground">{intro}</p>}
      </div>
      {children}
    </div>
  )
}

/** A number that counts up to its value once, then follows changes without fuss. */
export function CountUp({ value, duration = 900 }: { value: number; duration?: number }) {
  const [shown, setShown] = useState(0)
  const from = useRef(0)
  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    const start = from.current
    if (reduce || start === value) {
      setShown(value)
      from.current = value
      return
    }
    let raf = 0
    const t0 = performance.now()
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / duration)
      const eased = 1 - Math.pow(1 - k, 3)
      setShown(Math.round(start + (value - start) * eased))
      if (k < 1) raf = requestAnimationFrame(tick)
      else from.current = value
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, duration])
  return <>{shown}</>
}

/** Grey shimmer block while something loads. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn("skeleton block rounded-md", className)} />
}

/** Small green "Live" marker for pages that refresh on their own. */
export function LiveDot({ label = "Live" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-xs font-medium text-safe-text">
      <span className="animate-live size-2 rounded-full bg-safe" />
      {label}
    </span>
  )
}
