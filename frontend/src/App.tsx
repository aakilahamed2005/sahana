import { useState } from "react"
import { NavLink, Outlet, useLocation } from "react-router-dom"
import { BarChart3, ClipboardList, LifeBuoy, Menu, Search, Upload, Waves, X } from "lucide-react"
import { cn } from "@/lib/utils"

const PUBLIC_LINKS = [
  { to: "/", label: "Request help", icon: LifeBuoy, end: true },
  { to: "/flood-levels", label: "River levels", icon: Waves },
  { to: "/track", label: "Check a request", icon: Search },
]

const COORDINATOR_LINKS = [
  { to: "/command", label: "Command centre", icon: ClipboardList },
  { to: "/stats", label: "Statistics", icon: BarChart3 },
  { to: "/import", label: "WhatsApp import", icon: Upload },
]

function Mark() {
  // A roof over a water line: the product in one shape
  return (
    <svg viewBox="0 0 24 24" className="size-6 text-primary" aria-hidden>
      <path d="M4 11 12 4l8 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      <path
        d="M3 17c2 0 2-1.5 4.5-1.5S10 17 12 17s2-1.5 4.5-1.5S19 17 21 17"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  )
}

function NavGroup({ title, links, onNavigate }: { title: string; links: typeof PUBLIC_LINKS; onNavigate: () => void }) {
  return (
    <div>
      <p className="px-3 pb-1.5 text-xs font-medium text-muted-foreground">{title}</p>
      <ul className="space-y-0.5">
        {links.map(({ to, label, icon: Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors",
                  isActive
                    ? "bg-accent font-semibold text-primary"
                    : "text-foreground/80 hover:bg-secondary hover:text-foreground",
                )
              }
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function App() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  // The command centre fills the screen; other pages scroll inside the main area.
  const fullBleed = pathname.startsWith("/command")

  const sidebar = (
    <div className="flex h-full flex-col gap-6 px-3 py-4">
      <div className="flex items-center gap-2 px-3">
        <Mark />
        <span className="text-base font-bold tracking-tight">Sahana</span>
        <span className="font-sinhala text-sm text-muted-foreground">සහන</span>
      </div>
      <nav className="flex flex-col gap-6" aria-label="Main">
        <NavGroup title="For the public" links={PUBLIC_LINKS} onNavigate={() => setOpen(false)} />
        <NavGroup title="For coordinators" links={COORDINATOR_LINKS} onNavigate={() => setOpen(false)} />
      </nav>
      <div className="mt-auto rounded-lg bg-[#fbe7e5] px-3 py-3 text-[#a3170e]">
        <p className="text-sm font-semibold">Life in danger?</p>
        <p className="mt-0.5 text-sm">
          Call <a href="tel:117" className="font-bold underline underline-offset-2">117</a> (Disaster Management Centre)
        </p>
        <p className="mt-1 text-xs opacity-80">Police 119, ambulance 1990</p>
      </div>
    </div>
  )

  return (
    <div className="flex h-dvh bg-background text-foreground">
      {/* Sidebar: always visible on large screens */}
      <aside className="hidden w-60 shrink-0 border-r bg-card lg:block">{sidebar}</aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-[1000] lg:hidden">
          <button className="absolute inset-0 bg-foreground/30" aria-label="Close menu" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 border-r bg-card shadow-xl">{sidebar}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center gap-3 border-b bg-card px-3 lg:hidden">
          <button
            className="rounded-md p-1.5 hover:bg-secondary"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
          <Mark />
          <span className="font-bold tracking-tight">Sahana</span>
          <a href="tel:117" className="ml-auto rounded-md bg-[#d42a1f] px-2.5 py-1 text-sm font-semibold text-white">
            Call 117
          </a>
        </header>
        <main className={cn("min-h-0 flex-1", fullBleed ? "overflow-hidden" : "overflow-y-auto")}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
