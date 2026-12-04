import { NavLink, Outlet } from "react-router-dom"
import { cn } from "@/lib/utils"

const links = [
  { to: "/command", label: "Command centre" },
  { to: "/report", label: "Report" },
  { to: "/import", label: "WhatsApp import" },
]

export default function App() {
  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <header className="flex h-12 shrink-0 items-center gap-8 border-b bg-card px-4">
        <div className="flex items-center gap-2">
          {/* Mark: a water line under a roof, the core of the product in one shape */}
          <svg viewBox="0 0 24 24" className="size-5 text-primary" aria-hidden>
            <path d="M4 11 12 4l8 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
            <path
              d="M3 17c2 0 2-1.5 4.5-1.5S10 17 12 17s2-1.5 4.5-1.5S19 17 21 17"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
          <span className="text-[15px] font-bold tracking-tight">Sahana</span>
          <span className="font-sinhala text-sm text-muted-foreground">සහන</span>
        </div>
        <nav className="flex h-full gap-5" aria-label="Main">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                cn(
                  "flex h-full items-center border-b-2 text-sm transition-colors",
                  isActive
                    ? "border-primary font-semibold text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="min-h-0 flex-1">
        <Outlet />
      </main>
    </div>
  )
}
