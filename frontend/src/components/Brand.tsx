import { Link } from "react-router-dom"
import { cn } from "@/lib/utils"

/** A roof over a water line: the product in one shape. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
      <path d="M4 11 12 4l8 7" strokeLinejoin="round" />
      <path d="M3 17c2 0 2-1.5 4.5-1.5S10 17 12 17s2-1.5 4.5-1.5S19 17 21 17" strokeLinecap="round" />
    </svg>
  )
}

export function Brand({ to = "/", subtitle }: { to?: string; subtitle?: string }) {
  return (
    <Link to={to} className="flex items-center gap-2.5 text-foreground no-underline">
      <span className="flex size-9 items-center justify-center rounded-[10px] bg-navy text-white">
        <Mark className="size-[22px]" />
      </span>
      <span className="text-[19px] font-bold tracking-tight">Sahana</span>
      {subtitle ? (
        <span className="rounded-md bg-accent px-2 py-0.5 text-xs font-semibold text-action-dark">{subtitle}</span>
      ) : (
        <span className="font-sinhala text-[15px] text-muted-foreground">සහන</span>
      )}
    </Link>
  )
}
