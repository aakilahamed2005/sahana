import type { ReactNode } from "react"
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
    <section className={cn("rounded-xl border bg-card", className)}>
      {(title || action) && (
        <div className="flex items-center gap-3 border-b px-4 py-3">
          {title && <h2 className="text-sm font-semibold">{title}</h2>}
          {action && <div className="ml-auto">{action}</div>}
        </div>
      )}
      <div className="p-4">{children}</div>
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
    <div className="rounded-xl border bg-card px-4 py-3">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums" style={color ? { color } : undefined}>
        {value}
      </p>
      {note && <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>}
    </div>
  )
}

/** Horizontal bars for a ranked list (districts, needs). */
export function BarList({
  rows,
  color = "#1f5fad",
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
              className="block h-full rounded-full"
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
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {intro && <p className="mt-1.5 max-w-3xl text-[15px] leading-relaxed text-muted-foreground">{intro}</p>}
      </div>
      {children}
    </div>
  )
}
