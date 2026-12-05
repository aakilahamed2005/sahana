import { Link, NavLink, Outlet, useLocation } from "react-router-dom"
import { Lock } from "lucide-react"
import { Brand } from "@/components/Brand"
import { LANDING, STRINGS, type UiLang } from "@/lib/i18n"
import { LangProvider, useLang } from "@/lib/lang"
import { scriptFont } from "@/lib/labels"
import { cn } from "@/lib/utils"

export default function PublicLayout() {
  return (
    <LangProvider>
      <PublicShell />
    </LangProvider>
  )
}

function PublicShell() {
  const { lang, setLang } = useLang()
  const t = LANDING[lang]
  const { pathname } = useLocation()
  const onLanding = pathname === "/"
  const font = scriptFont(lang)

  return (
    <div className="min-h-dvh bg-background text-foreground">
      {/* Floating glass navbar. On the landing page it overlaps the hero picture. */}
      <div className={cn("sticky top-4 z-50 px-4 pt-4", onLanding && "-mb-[92px]")}>
        <header className="glass mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border border-white/60 py-2.5 pr-3 pl-4 shadow-[0_8px_28px_rgba(16,24,40,0.14)]">
          <Brand />
          <nav aria-label="Main" className={cn("hidden items-center gap-5 text-[15px] font-medium md:flex", font)}>
            <NavLink to="/rivers" className={({ isActive }) => cn("hover:text-primary", isActive && "text-primary")}>
              {t.navRivers}
            </NavLink>
            <NavLink to="/track" className={({ isActive }) => cn("hover:text-primary", isActive && "text-primary")}>
              {t.navTrack}
            </NavLink>
            {onLanding && (
              <a href="#how" className="hover:text-primary">
                {t.navHow}
              </a>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <LanguageSwitch lang={lang} onChange={setLang} />
            {/* Small, out of the public's way */}
            <Link
              to="/console/sign-in"
              className="flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground"
              aria-label={t.coordinator}
            >
              <Lock className="size-3.5" aria-hidden />
              <span className={cn("hidden lg:inline", font)}>{t.coordinator}</span>
            </Link>
          </div>
        </header>
      </div>

      <main>
        <Outlet />
      </main>

      <footer className="border-t bg-card">
        <div className={cn("mx-auto flex max-w-6xl flex-wrap gap-x-6 gap-y-2 px-6 py-5 text-[13px] text-muted-foreground", font)}>
          <span>{t.footerData}</span>
          <span className="sm:ml-auto">{t.footerWarn}</span>
        </div>
      </footer>
    </div>
  )
}

function LanguageSwitch({ lang, onChange }: { lang: UiLang; onChange: (l: UiLang) => void }) {
  return (
    <div role="radiogroup" aria-label="Language" className="flex rounded-[11px] border border-foreground/10 bg-white/70 p-[3px]">
      {(["si", "ta", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={lang === l}
          onClick={() => onChange(l)}
          className={cn(
            "rounded-lg px-3 py-1.5 text-sm transition-colors",
            lang === l ? "bg-primary font-semibold text-primary-foreground" : "text-foreground hover:bg-accent",
            scriptFont(l),
          )}
        >
          {STRINGS[l].langName}
        </button>
      ))}
    </div>
  )
}
