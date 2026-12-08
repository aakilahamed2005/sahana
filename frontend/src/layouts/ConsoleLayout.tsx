import { useState } from "react"
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom"
import { BarChart3, ClipboardList, Home, Menu, Upload, Waves, X } from "lucide-react"
import { Mark } from "@/components/Brand"
import { currentCoordinator, signOut } from "@/lib/auth"
import { cn } from "@/lib/utils"

const LINKS = [
  { to: "/console", label: "Dashboard", icon: Home, end: true },
  { to: "/console/stats", label: "Statistics", icon: BarChart3 },
  { to: "/console/rivers", label: "River levels", icon: Waves },
  { to: "/console/import", label: "WhatsApp import", icon: Upload },
]

export default function ConsoleLayout() {
  const user = currentCoordinator()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)

  if (!user) return <Navigate to="/console/sign-in" replace state={{ from: pathname }} />

  const sidebar = (
    <div className="flex h-full flex-col bg-navy">
      {/* Brand block */}
      <div className="flex items-center gap-2.5 border-b px-5 py-[18px] text-white">
        <span className="flex size-9 items-center justify-center rounded-[10px] bg-gradient-to-br from-[#2b6fd0] to-[#123f7a] shadow-[0_6px_18px_rgb(43_111_208/0.35)]">
          <Mark className="size-[22px]" />
        </span>
        <span className="leading-tight">
          <span className="block text-[15px] font-bold">Sahana</span>
          <span className="block text-xs font-medium text-muted-foreground">Coordination</span>
        </span>
      </div>
      <nav aria-label="Console" className="flex flex-col gap-0.5 px-2.5 py-3.5 text-sm">
        {LINKS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setOpen(false)}
            className={({ isActive }) =>
              cn(
                "relative flex items-center gap-3 rounded-[10px] px-3 py-2.5 transition-colors",
                isActive
                  ? "bg-accent font-semibold text-accent-foreground before:absolute before:inset-y-2 before:-left-2.5 before:w-[3px] before:rounded-r-full before:bg-primary"
                  : "text-foreground/75 hover:bg-white/[0.04] hover:text-foreground",
              )
            }
          >
            <Icon className="size-[18px]" aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="mx-3 mt-auto mb-4 rounded-xl border bg-card/60 p-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 flex-none items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-foreground">
            {user.name.slice(0, 1).toUpperCase()}
          </span>
          <p className="min-w-0 truncate text-[13px] font-semibold">{user.name}</p>
        </div>
        <p className="mt-0.5 mb-2.5 truncate text-xs text-muted-foreground">{user.email}</p>
        <button
          type="button"
          onClick={() => {
            signOut()
            navigate("/console/sign-in")
          }}
          className="w-full rounded-[10px] border px-3 py-1.5 text-[13px] transition-colors hover:bg-secondary"
        >
          Sign out
        </button>
        <Link to="/" className="mt-2 block text-center text-xs text-muted-foreground hover:text-foreground">
          Open the public site
        </Link>
      </div>
    </div>
  )

  return (
    <div className="flex h-dvh bg-background text-foreground">
      <aside className="hidden w-60 shrink-0 border-r lg:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-[1000] lg:hidden">
          <button className="absolute inset-0 bg-black/60 backdrop-blur-sm" aria-label="Close menu" onClick={() => setOpen(false)} />
          <aside className="animate-in slide-in-from-left absolute inset-y-0 left-0 w-72 border-r shadow-xl duration-300">{sidebar}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center gap-3 border-b bg-navy px-3 lg:hidden">
          <button className="rounded-md p-1.5 hover:bg-white/10" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen((v) => !v)}>
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
          <ClipboardList className="size-5" aria-hidden />
          <span className="font-semibold">Sahana coordination</span>
        </header>
        <main key={pathname} className="animate-page grid-surface min-h-0 flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
