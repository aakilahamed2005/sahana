import { NavLink, Outlet } from "react-router-dom"
import { cn } from "@/lib/utils"

const links = [
  { to: "/command", label: "Command centre" },
  { to: "/report", label: "Report (citizen)" },
  { to: "/import", label: "WhatsApp import" },
]

export default function App() {
  return (
    <div className="flex h-screen flex-col bg-background text-foreground">
      <header className="flex items-center gap-6 border-b px-4 py-2">
        <div className="flex items-baseline gap-2">
          <span className="text-lg font-semibold">Sahana</span>
          <span className="font-sinhala text-sm text-muted-foreground">සහන</span>
        </div>
        <nav className="flex gap-1">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                cn(
                  "rounded-md px-3 py-1.5 text-sm transition-colors",
                  isActive ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted",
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
